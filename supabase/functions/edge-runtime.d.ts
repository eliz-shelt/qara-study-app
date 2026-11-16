/**
 * Globals the Supabase Edge Runtime provides. The app typecheck does not
 * load Deno's own types.
 */
declare namespace Deno {
  /**
   * Variables injected into the function. Secrets stay here.
   */
  const env: {
    /**
     * Reads one variable, or `undefined` when it is unset.
     *
     * @param name - Variable name.
     * @returns The value, or `undefined`.
     */
    get(name: string): string | undefined;
  };

  /**
   * Serves HTTP requests for the function.
   *
   * @param handler - Request handler.
   */
  function serve(
    handler: (request: Request) => Response | Promise<Response>,
  ): void;

  /**
   * Reads a UTF-8 file. The discussion prompt is read on each request.
   *
   * @param path - File URL or path.
   * @returns The file text.
   */
  function readTextFile(path: string | URL): Promise<string>;
}
