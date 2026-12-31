import { App, MarkdownRenderChild, parseYaml } from "obsidian";
import { of as maybeOf } from "true-myth/maybe";
import Result, { ok, tryOr } from "true-myth/result";
import type { StandardSchemaV1 } from "true-myth/standard-schema";
import { fromResult as taskFromResult, withRetries } from "true-myth/task";
import { linear } from "true-myth/task/delay";
import { fromMaybe, fromResult as maybeFromResult } from "true-myth/toolbelt";

import {
  type CodeblockContents,
  type FileEmbedContents,
  parseCodeblockContents,
} from "../schema/code-block-contents";
import { fromCardStructure, getFailureResultMessages } from "../schema/card";
import type { CardStructure } from "../schema/card-structure";
import type { InternalLink } from "../schema/internal-link";

import {
  getFrontmatter,
  resolveFileCardProps,
  resolveFileReference,
} from "../resolvers/card/from-frontmatter";
import { resolveComponentPropsFromCard } from "../resolvers/card-to-component-props";

import { ErrorCodeblockRenderer, type Props as ErrorProps } from "./error-card";
import { LinkCardCodeblockRenderer } from "./link-card";
import { FileCardCodeblockRenderer } from "./file-card";

/**
 * Common information that needs to be passed from the Plugin through
 * the rest of the rendering infrastructure
 */
export type RenderingContext = {
  app: App;
  containerEl: HTMLElement;
};

type ParseError = string | StandardSchemaV1.FailureResult;

/**
 * Renders a card into the container element, regardless of which Markdown
 * syntax was used to describe it
 */
export abstract class CardProcessor extends MarkdownRenderChild {
  /**
   * The path to the file rendering the card
   *
   * This is necessary to resolve links relative to that file, including a
   * "self"-referencing file card
   */
  private sourcePath: string;

  private context: RenderingContext;

  constructor(sourcePath: string, context: RenderingContext) {
    super(context.containerEl);

    this.sourcePath = sourcePath;
    this.context = context;
  }

  /**
   * Determine what should be rendered in the card
   */
  protected abstract parseContents(): Result<CodeblockContents, ParseError>;

  async onload() {
    const codeblockRenderer = withRetries(
      () =>
        taskFromResult(this.parseContents())
          .andThen((contents) => {
            if ("file" in contents) {
              return this.createFileCardRenderer(contents, this.containerEl);
            } else {
              return ok(this.createInlineLinkCardRenderer(contents));
            }
          })
          .mapRejected((error) =>
            Array.isArray(error)
              ? error
              : typeof error === "string"
                ? [error]
                : getFailureResultMessages(error),
          ),
      linear().take(100),
    );

    const cardView = await codeblockRenderer.match({
      Resolved: (value) => value,
      Rejected: (reason) => {
        const latestRejectionMessages =
          reason.rejections[reason.rejections.length - 1];

        return this.createErrorRenderer({
          title: `Tried ${reason.tries} times in ${reason.totalDuration}ms; latest error:`,
          messages: latestRejectionMessages,
        });
      },
    });

    this.addChild(cardView);
  }

  /**
   * Renders and returns the Svelte component used to render a file
   */
  private createFileCardRenderer({ file }: FileEmbedContents, el: HTMLElement) {
    const isSelfReference = file === "self";
    const link: InternalLink = isSelfReference
      ? { type: "internal", value: this.sourcePath }
      : file;

    return resolveFileReference(link, this.sourcePath, this.context.app)
      .andThen((file) =>
        fromMaybe(
          [`Frontmatter for "${link.value}" not loaded into cache`],
          getFrontmatter(file, this.context.app),
        ).map((frontmatter) => [file, frontmatter] as const),
      )
      .andThen(([file, frontmatter]) =>
        resolveFileCardProps(frontmatter, file, this.context.app).map(
          (props) => [file, props] as const,
        ),
      )
      .map(([file, props]) => {
        const codeblockRenderer = isSelfReference
          ? // A "self" reference should link to the URL; otherwise the file contains
            // a link to itself, which isn't that useful!
            new LinkCardCodeblockRenderer({ card: props }, this.context)
          : // Otherwise, render a link to the file; the URL can be opened or copied
            // from the buttons in the card if the user wants that instead
            new FileCardCodeblockRenderer({ card: props }, this.context);

        this.registerEvent(
          this.context.app.metadataCache.on(
            "changed",
            (changedFile, _data, { frontmatter }) => {
              if (changedFile.path === file.path) {
                const maybeUpdatedProps = maybeOf(frontmatter).andThen(
                  (frontmatter) =>
                    maybeFromResult(
                      resolveFileCardProps(frontmatter, file, this.context.app),
                    ),
                );

                if (maybeUpdatedProps.isJust) {
                  codeblockRenderer.setProps({ card: maybeUpdatedProps.value });
                }
              }
            },
          ),
        );

        return codeblockRenderer;
      });
  }

  private createInlineLinkCardRenderer(structure: CardStructure) {
    const card = fromCardStructure(structure);
    const linkCardProps = resolveComponentPropsFromCard(card, this.context.app);

    return new LinkCardCodeblockRenderer({ card: linkCardProps }, this.context);
  }

  private createErrorRenderer(props: ErrorProps) {
    return new ErrorCodeblockRenderer(props, this.context);
  }
}

/**
 * Renders a card described by the YAML contents of a codeblock
 */
export class CodeBlockProcessor extends CardProcessor {
  /**
   * The raw contents of the codeblock being rendered
   */
  private source: string;

  constructor(source: string, sourcePath: string, context: RenderingContext) {
    super(sourcePath, context);

    this.source = source;
  }

  protected parseContents() {
    return tryOr<unknown, ParseError>("Failed to parse YAML", () =>
      parseYaml(this.source),
    ).andThen((yaml) => parseCodeblockContents(yaml));
  }
}
