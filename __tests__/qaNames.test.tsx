// The private test site is "QA" wherever a person sees it: app name and status-bar badge.
import { bannerLabel } from "@/components/TestBanner";

function configFor(environment: string): { name: string; android?: { package?: string } } {
  const before = process.env.EXPO_PUBLIC_ENVIRONMENT;
  process.env.EXPO_PUBLIC_ENVIRONMENT = environment;
  let config: { name: string; android?: { package?: string } } = { name: "" };
  jest.isolateModules(() => {
    config = require("../app.config").default;
  });
  if (before === undefined) delete process.env.EXPO_PUBLIC_ENVIRONMENT;
  else process.env.EXPO_PUBLIC_ENVIRONMENT = before;
  return config;
}

test("the QA build is named VRC Rides (QA) and keeps its app id", () => {
  const config = configFor("staging");
  expect(config.name).toBe("VRC Rides (QA)");
  expect(config.android?.package).toBe("com.vrcrides.app.staging");
});

test("the badge says QA on the QA build and TEST elsewhere", () => {
  expect(bannerLabel("staging")).toBe("QA");
  expect(bannerLabel("development")).toBe("TEST development");
});
