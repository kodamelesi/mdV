import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { toRawUrl, urlToFileName } from "../../src/lib/utils/url";

describe("toRawUrl", () => {
  it("turns a GitHub page into its raw address", () => {
    expect(toRawUrl("https://github.com/user/repo/blob/main/docs/README.md")).toBe(
      "https://raw.githubusercontent.com/user/repo/main/docs/README.md"
    );
  });

  it("turns a gist into its raw address", () => {
    expect(toRawUrl("https://gist.github.com/user/abc123")).toBe("https://gist.githubusercontent.com/user/abc123/raw");
  });

  it("reads a GitLab page through the files API", () => {
    expect(toRawUrl("https://gitlab.com/user/repo/-/blob/main/README.md")).toBe(
      "https://gitlab.com/api/v4/projects/user%2Frepo/repository/files/README.md/raw?ref=main"
    );
  });

  it("keeps GitLab subgroups and folders, and takes a raw address too", () => {
    expect(toRawUrl("https://gitlab.com/group/sub/repo/-/raw/v1.2/docs/My%20Notes.md")).toBe(
      "https://gitlab.com/api/v4/projects/group%2Fsub%2Frepo/repository/files/docs%2FMy%20Notes.md/raw?ref=v1.2"
    );
  });

  it("turns a Bitbucket page into its raw address", () => {
    expect(toRawUrl("https://bitbucket.org/user/repo/src/main/README.md")).toBe(
      "https://bitbucket.org/user/repo/raw/main/README.md"
    );
  });

  it("leaves other addresses alone", () => {
    expect(toRawUrl("https://raw.githubusercontent.com/u/r/main/a.md")).toBe("https://raw.githubusercontent.com/u/r/main/a.md");
    expect(toRawUrl("not a url")).toBe("not a url");
  });

  it("names the document after the file in the address", () => {
    expect(urlToFileName("https://gitlab.com/user/repo/-/blob/main/docs/Guide.md")).toBe("Guide.md");
  });
});

describe("content security policy", () => {
  // The webview refuses a fetch to a host the policy does not name, so every
  // host toRawUrl can produce has to be in it.
  it("allows every host a document can be fetched from", () => {
    const conf = JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8"));
    const connect = /connect-src ([^;]+)/.exec(conf.app.security.csp)![1].split(" ");
    for (const page of [
      "https://github.com/u/r/blob/main/a.md",
      "https://gist.github.com/u/abc",
      "https://gitlab.com/u/r/-/blob/main/a.md",
      "https://bitbucket.org/u/r/src/main/a.md",
    ]) {
      expect(connect).toContain(new URL(toRawUrl(page)).origin);
    }
  });
});
