/** A stand-in for expo-router: tests set the current route and read what the screen navigated to. */
export const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn(), setParams: jest.fn() };
export const route: { pathname: string; params: Record<string, string>; segments: string[] } = {
  pathname: "/",
  params: {},
  segments: [],
};

export function setRoute(pathname: string, params: Record<string, string> = {}): void {
  route.pathname = pathname;
  route.params = params;
  route.segments = pathname.split("/").filter(Boolean);
}

export function resetRouter(): void {
  router.push.mockReset();
  router.replace.mockReset();
  router.back.mockReset();
  router.dismissTo.mockReset();
  router.setParams.mockReset();
  setRoute("/");
}
