import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getServicePhotoFallback } from "../service-photo-fallback.ts";

describe("Bella Vita service photo fallbacks", () => {
  it("uses the matching bundled image for known seeded services", () => {
    assert.equal(
      getServicePhotoFallback("bella-vita", "Balayage & gloss"),
      "/images/storefront/Salon%20Service%20photograph.png"
    );
    assert.equal(
      getServicePhotoFallback("bella-vita", "Wellness massage"),
      "/images/storefront/Massage%20Service%20photograph.png"
    );
    assert.equal(
      getServicePhotoFallback("bella-vita", "Hydra facial treatment"),
      "/images/storefront/Facial%20Service%20photograph.png"
    );
  });

  it("does not apply Bella Vita demo photos to other tenants or unknown services", () => {
    assert.equal(getServicePhotoFallback("another-tenant", "Balayage & gloss"), null);
    assert.equal(getServicePhotoFallback("bella-vita", "New custom service"), null);
  });
});
