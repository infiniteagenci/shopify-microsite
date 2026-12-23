// Pages Functions can't send email or run a browser, so /api/* is handled by the Worker in worker/.
type Context = { request: Request; env: { API: { fetch(request: Request): Promise<Response> } } };

export const onRequest = ({ request, env }: Context) => env.API.fetch(request);
