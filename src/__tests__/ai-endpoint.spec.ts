import { buildRequestBody, messagesEndpoint } from "@/lib/ai/common";

describe("Ollama endpoint", () => {
  it.each([
    "http://127.0.0.1:11434",
    "http://127.0.0.1:11434/",
    "http://127.0.0.1:11434/api"
  ])("uses /api/chat for %s", (baseUrl) => {
    expect(messagesEndpoint(baseUrl)).toBe("http://127.0.0.1:11434/api/chat");
  });

  it("disables Qwen thinking for a short JSON response", () => {
    expect(buildRequestBody("http://127.0.0.1:11434/api", "qwen3:1.7b", "system", "prompt", 0.1, 512)).toMatchObject({
      think: false,
      format: "json"
    });
  });
});
