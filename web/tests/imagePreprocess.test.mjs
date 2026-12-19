import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeImageMime,
  validateMinimumDimensions,
  computeExportDimensions,
  MAX_LONGEST_EDGE_PX,
  MIN_CROP_DIMENSION_PX
} from "../src/utils/imagePreprocess.js";

test("normalizeImageMime accepts JPEG and PNG only", () => {
  assert.equal(normalizeImageMime("image/jpeg"), "image/jpeg");
  assert.equal(normalizeImageMime("image/jpg"), "image/jpeg");
  assert.equal(normalizeImageMime("IMAGE/PNG"), "image/png");
  assert.equal(normalizeImageMime("image/webp"), null);
  assert.equal(normalizeImageMime("image/gif"), null);
});

test("validateMinimumDimensions enforces >= 512x512 px", () => {
  assert.doesNotThrow(() => validateMinimumDimensions(MIN_CROP_DIMENSION_PX, MIN_CROP_DIMENSION_PX));
  assert.doesNotThrow(() => validateMinimumDimensions(1200, 800));
  assert.throws(() => validateMinimumDimensions(511, 800), /512x512/);
  assert.throws(() => validateMinimumDimensions(800, 500), /512x512/);
});

test("computeExportDimensions caps longest edge at 2048 px without upscaling", () => {
  assert.deepEqual(computeExportDimensions(600, 800), { width: 600, height: 800 });
  assert.deepEqual(computeExportDimensions(MAX_LONGEST_EDGE_PX, 1024), {
    width: 2048,
    height: 1024
  });
  assert.deepEqual(computeExportDimensions(4096, 2048), { width: 2048, height: 1024 });
  assert.deepEqual(computeExportDimensions(1500, 3000), { width: 1024, height: 2048 });
});
