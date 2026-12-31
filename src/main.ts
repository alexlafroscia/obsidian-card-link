import "./global.css";

import { Plugin, MarkdownView, Editor, Menu, MenuItem, Notice } from "obsidian";
import Task from "true-myth/task";

import {
  type ObsidianAutoCardLinkSettings,
  ObsidianAutoCardLinkSettingTab,
  DEFAULT_SETTINGS,
} from "src/settings";
import { EditorExtensions } from "src/editor_enhancements";
import { CheckIf } from "src/checkif";
import { linkRegex } from "src/regex";

import { convertUrlToCodeBlock } from "./codeblock-generator";
import { CodeBlockProcessor } from "./codeblock-processor";
import { processCallouts } from "./callout-processor";
import { FileCardListView } from "./bases-views/file-card-list";
import { getViewOptions } from "./bases-views/file-card-list-config";

function notifyUserOfError<T>(task: Task<T, string>): Task<T, void> {
  return task.mapRejected((error) => {
    new Notice(error);
  });
}

export default class ObsidianAutoCardLink extends Plugin {
  settings?: ObsidianAutoCardLinkSettings;

  async onload() {
    await this.loadSettings();

    this.registerMarkdownCodeBlockProcessor(
      "cardlink",
      async (source, containerEl, context) => {
        context.addChild(
          new CodeBlockProcessor(source, context.sourcePath, {
            containerEl,
            app: this.app,
          }),
        );
      },
    );

    this.registerMarkdownPostProcessor((el, context) =>
      processCallouts(el, context, this.app),
    );

    this.registerBasesView("file-card-list", {
      name: "File Card List",
      icon: "link",
      factory: (controller, el) => new FileCardListView(controller, el),
      options: getViewOptions,
    });

    this.addCommand({
      id: "auto-card-link-paste-and-enhance",
      name: "Paste URL and enhance to card link",
      editorCallback: async (editor: Editor) => {
        await this.manualPasteAndEnhanceURL(editor);
      },
      hotkeys: [],
    });

    this.addCommand({
      id: "auto-card-link-enhance-selected-url",
      name: "Enhance selected URL to card link",
      editorCheckCallback: (checking: boolean, editor: Editor) => {
        // if offline, not showing command
        if (!navigator.onLine) return false;

        if (checking) return true;

        this.enhanceSelectedURL(editor);
      },
      hotkeys: [
        {
          modifiers: ["Mod", "Shift"],
          key: "e",
        },
      ],
    });

    this.registerEvent(this.app.workspace.on("editor-paste", this.onPaste));

    this.registerEvent(this.app.workspace.on("editor-menu", this.onEditorMenu));

    this.addSettingTab(new ObsidianAutoCardLinkSettingTab(this.app, this));
  }

  private enhanceSelectedURL(editor: Editor): void {
    const selectedText = EditorExtensions.getSelectedText(editor).trim();

    for (const line of selectedText.split(/[\n ]/)) {
      if (CheckIf.isUrl(line)) {
        notifyUserOfError(convertUrlToCodeBlock(editor, line));
      } else if (CheckIf.isLinkedUrl(line)) {
        const url = this.getUrlFromLink(line);
        notifyUserOfError(convertUrlToCodeBlock(editor, url));
      }
    }
  }

  private async manualPasteAndEnhanceURL(editor: Editor): Promise<void> {
    // if no clipboardText, do nothing
    const clipboardText = await navigator.clipboard.readText();
    if (clipboardText == null || clipboardText == "") {
      return;
    }

    // if offline, just paste
    if (!navigator.onLine) {
      editor.replaceSelection(clipboardText);
      return;
    }

    console.log(clipboardText);
    console.log(CheckIf.isUrl(clipboardText));

    // If not URL, just paste
    if (!CheckIf.isUrl(clipboardText) || CheckIf.isImage(clipboardText)) {
      editor.replaceSelection(clipboardText);
      return;
    }

    await notifyUserOfError(convertUrlToCodeBlock(editor, clipboardText));
  }

  private onPaste = async (
    evt: ClipboardEvent,
    editor: Editor,
  ): Promise<void> => {
    // if enhanceDefaultPaste is false, do nothing
    if (!this.settings?.enhanceDefaultPaste) return;

    // if offline, do nothing
    if (!navigator.onLine) return;

    if (evt.clipboardData == null) return;

    // If clipboardData includes any files, we return false to allow the default paste handler to take care of it.
    if (evt.clipboardData.files.length > 0) return;

    const clipboardText = evt.clipboardData.getData("text/plain");
    if (clipboardText == null || clipboardText == "") return;

    // If its not a URL, we return false to allow the default paste handler to take care of it.
    // Similarly, image urls don't have a meaningful attribute so downloading it
    // to fetching metadata is a waste of bandwidth.
    if (!CheckIf.isUrl(clipboardText) || CheckIf.isImage(clipboardText)) {
      return;
    }

    // We've decided to handle the paste, stop propagation to the default handler.
    evt.stopPropagation();
    evt.preventDefault();

    await notifyUserOfError(convertUrlToCodeBlock(editor, clipboardText));
  };

  private onEditorMenu = (menu: Menu) => {
    // if showInMenuItem setting is false, now showing menu item
    if (!this.settings?.showInMenuItem) return;

    menu.addItem((item: MenuItem) => {
      item
        .setTitle("Paste URL and enhance to card link")
        .setIcon("paste")
        .onClick(async () => {
          const editor = this.getEditor();
          if (!editor) return;
          this.manualPasteAndEnhanceURL(editor);
        });
    });

    // if offline, not showing "Enhance selected URL to card link" item
    if (!navigator.onLine) return;

    menu.addItem((item: MenuItem) => {
      item
        .setTitle("Enhance selected URL to card link")
        .setIcon("link")
        .onClick(() => {
          const editor = this.getEditor();
          if (!editor) return;
          this.enhanceSelectedURL(editor);
        });
    });

    return;
  };

  private getEditor(): Editor | undefined {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view) return;
    return view.editor;
  }

  private getUrlFromLink(link: string): string {
    const urlRegex = new RegExp(linkRegex);
    const regExpExecArray = urlRegex.exec(link);
    if (regExpExecArray === null || regExpExecArray.length < 2) {
      return "";
    }
    return regExpExecArray[2];
  }

  onunload() {
    console.log("unloading auto-card-link");
  }

  private async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}
