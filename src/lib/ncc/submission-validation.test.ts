import { describe, it as test } from "node:test";
import { equal, doesNotThrow, throws } from "node:assert/strict";
import {
  OMEGA_MAX_FILE_BYTES,
  omegaPresentationError,
} from "./submission-validation.ts";

function assertValid(filename: string, size: number) {
  doesNotThrow(() => {
    const error = omegaPresentationError(filename, size);
    if (error) throw new Error(error);
  });
}

function assertInvalid(filename: string, size: number) {
  throws(() => {
    const error = omegaPresentationError(filename, size);
    if (error) throw new Error(error);
  });
}

describe("Entrega final de Omega", () => {
  test("acepta un PDF o PowerPoint como archivo principal", () => {
    assertValid("final.pdf", 1024);
    assertValid("final.ppt", 1024);
    assertValid("final.pptx", 1024);
    assertInvalid("final.xlsx", 1024);
  });

  test("acepta exactamente 2 GB y rechaza cualquier archivo que los supere", () => {
    equal(OMEGA_MAX_FILE_BYTES, 2 * 1024 * 1024 * 1024);
    assertValid("final.pdf", OMEGA_MAX_FILE_BYTES);
    assertInvalid("final.pdf", OMEGA_MAX_FILE_BYTES + 1);
  });

  test("exige un archivo y un tamaño comprobable", () => {
    equal(typeof omegaPresentationError(null, 1024), "string");
    equal(typeof omegaPresentationError("final.pdf", null), "string");
  });
});
