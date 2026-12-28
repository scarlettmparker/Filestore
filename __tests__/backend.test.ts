import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { objectExists } from "~/server/backend";

describe("objectExists", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    process.env.GRAPHQL_ENDPOINT = "http://localhost:8083/graphql";
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns true when the object view request succeeds", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 206 }));

    const result = await objectExists("bucket", "folder/movie.mkv");

    expect(result).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8083/api/view/bucket?key=folder%2Fmovie.mkv",
      expect.objectContaining({ headers: { Range: "bytes=0-0" } }),
    );
  });

  it("returns false when the object view request fails", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));

    expect(await objectExists("bucket", "movie.mkv")).toBe(false);
  });

  it("returns false when the request throws", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));

    expect(await objectExists("bucket", "movie.mkv")).toBe(false);
  });
});
