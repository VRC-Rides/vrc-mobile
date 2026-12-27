import { fullPhotos, photoFor, sizedPhotos } from "@/lib/photos";

const img = { url: "http://x/a.jpg", thumb: "http://x/a_480.webp", medium: "http://x/a_960.webp", large: "http://x/a_1600.webp" };

test("a small screen gets the small copy, a big or sharp one a larger copy", () => {
  expect(photoFor(img, 160, 2)).toBe("http://x/a_480.webp");
  expect(photoFor(img, 390, 2)).toBe("http://x/a_960.webp");
  expect(photoFor(img, 390, 3)).toBe("http://x/a_1600.webp");
});

test("the viewer gets the large copy, and a photo with no copies uses the original", () => {
  expect(fullPhotos([img])).toEqual(["http://x/a_1600.webp"]);
  expect(sizedPhotos([{ url: "http://x/b.jpg" }], 390)).toEqual(["http://x/b.jpg"]);
  expect(fullPhotos([{ url: "http://x/b.jpg" }])).toEqual(["http://x/b.jpg"]);
});
