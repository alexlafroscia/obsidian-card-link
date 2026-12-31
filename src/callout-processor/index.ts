import {
  type App,
  type MarkdownPostProcessorContext,
  getLinkpath,
} from "obsidian";
import { ok } from "true-myth/result";

import { CardProcessor, type RenderingContext } from "../codeblock-processor";
import type { FileEmbedContents } from "../schema/code-block-contents";

import { findCardCallouts } from "./find-card-callouts";

/**
 * Renders a card for the note linked to from a callout
 */
class CalloutProcessor extends CardProcessor {
  private linkPath: string;

  constructor(linkPath: string, sourcePath: string, context: RenderingContext) {
    super(sourcePath, context);

    this.linkPath = linkPath;
  }

  protected parseContents() {
    return ok<FileEmbedContents, string>({
      file: { type: "internal", value: this.linkPath },
    });
  }
}

/**
 * Replaces each `cardlink` callout with the card for the note it links to
 *
 * ```markdown
 * > [!cardlink] [[Some Other Note]]
 * ```
 */
export function processCallouts(
  el: HTMLElement,
  context: MarkdownPostProcessorContext,
  app: App,
) {
  for (const { calloutEl, link } of findCardCallouts(el)) {
    const containerEl = createDiv({ cls: "callout-cardlink" });
    calloutEl.replaceWith(containerEl);

    context.addChild(
      new CalloutProcessor(getLinkpath(link), context.sourcePath, {
        app,
        containerEl,
      }),
    );
  }
}
