import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
  siteOrigin,
} from "#src/components/site.ts";

import { OG_FONT } from "./og-font.ts";
import {
  clamp,
  graphemeCount,
  MAX_CATEGORY,
  MAX_DESCRIPTION,
  MAX_TITLE,
  sizeForTitle,
} from "./og-text.ts";

/**
 * /api/og — one share card for every page, 1200×630.
 *
 * The font is a repo-local subset of Noto Sans SC (SIL OFL): satori only accepts ttf / otf / woff,
 * and its built-in font has no CJK glyphs, so a Chinese title would render as blank boxes. The file
 * is imported through `import.meta.url` rather than fetched from a CDN — rendering a card must not
 * reach the network, and a deployment should not depend on a third-party font host. The subset covers
 * GB 2312 (6,892 characters) plus ASCII and CJK punctuation; a glyph outside it falls back to a
 * blank box, which is why titles are also length-clamped.
 */

export const runtime = "nodejs";

const SIZE = { height: 630, width: 1200 };
const FONT_FAMILY = "OgCJK";
const ACCENT = "#6d78ff";
const ACCENT_TEXT = "#9aa3ff";
const ACCENT_GLOW = "rgba(109, 120, 255, 0.13)";
const ACCENT_GLOW_DEEP = "rgba(72, 58, 168, 0.12)";
const BRAND_TILE = "#11131f";
const BRAND_BAR = "#f4f5ff";
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;

/**
 * The middle block may use what the padding, the 66px brand row, the footer row and its own 20px
 * top margin leave inside the fixed card. The clamps keep real content below this, so the cap only
 * engages when a font metric changes and clipping is preferable to covering the footer.
 */
const MIDDLE_MAX_HEIGHT = SIZE.height - 56 * 2 - 66 - 30 - 20;

/** ImageResponse wants an ArrayBuffer; a Buffer can share a larger slab, so copy its exact range. */
const toArrayBuffer = (bytes: Buffer): ArrayBuffer => {
  const copy = new ArrayBuffer(bytes.byteLength);

  new Uint8Array(copy).set(bytes);

  return copy;
};

const OG_FONT_DATA = toArrayBuffer(OG_FONT);

const GET = async (request: NextRequest): Promise<Response> => {
  const params = request.nextUrl.searchParams;
  const title = clamp(params.get("title"), MAX_TITLE, true) || SITE_TITLE;

  const description =
    clamp(params.get("description"), MAX_DESCRIPTION, true) || SITE_DESCRIPTION;

  const category = clamp(params.get("category"), MAX_CATEGORY);
  const rawDate = clamp(params.get("date"), 10);
  const date = DATE_PATTERN.test(rawDate) ? rawDate : "";
  const origin = await siteOrigin();
  const host = origin.replace(/^https?:\/\//u, "");
  const font = OG_FONT_DATA;
  const titleSize = sizeForTitle(graphemeCount(title));

  return new ImageResponse(
    <div
      style={{
        backgroundColor: "#0f1117",
        backgroundImage:
          "linear-gradient(135deg, #0a0c14 0%, #111426 55%, #171430 100%)",
        color: "#ffffff",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        justifyContent: "space-between",
        padding: "56px 64px",
        position: "relative",
        width: "100%",
      }}
    >
      <div
        style={{
          backgroundColor: ACCENT_GLOW,
          borderRadius: "270px",
          display: "flex",
          height: "540px",
          position: "absolute",
          right: "-130px",
          top: "-170px",
          width: "540px",
        }}
      />
      <div
        style={{
          backgroundColor: ACCENT_GLOW_DEEP,
          borderRadius: "250px",
          bottom: "-210px",
          display: "flex",
          height: "500px",
          left: "-150px",
          position: "absolute",
          width: "500px",
        }}
      />

      <div
        style={{
          alignItems: "center",
          display: "flex",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        <div style={{ alignItems: "center", display: "flex" }}>
          <div
            style={{
              backgroundColor: BRAND_TILE,
              borderRadius: "16px",
              boxShadow: "0 0 0 1px rgba(139, 140, 255, 0.22)",
              display: "flex",
              height: "66px",
              overflow: "hidden",
              position: "relative",
              width: "66px",
            }}
          >
            <div
              style={{
                backgroundColor: ACCENT,
                borderRadius: "999px",
                height: "41px",
                left: "12px",
                position: "absolute",
                top: "12px",
                width: "41px",
              }}
            />
            <div
              style={{
                backgroundColor: BRAND_TILE,
                borderRadius: "999px",
                height: "37px",
                left: "22px",
                position: "absolute",
                top: "12px",
                width: "37px",
              }}
            />
            <div
              style={{
                backgroundColor: BRAND_BAR,
                borderRadius: "999px",
                height: "4px",
                left: "29px",
                position: "absolute",
                top: "21px",
                width: "17px",
              }}
            />
            <div
              style={{
                backgroundColor: BRAND_BAR,
                borderRadius: "999px",
                height: "4px",
                left: "29px",
                position: "absolute",
                top: "29px",
                width: "21px",
              }}
            />
            <div
              style={{
                backgroundColor: BRAND_BAR,
                borderRadius: "999px",
                height: "4px",
                left: "29px",
                position: "absolute",
                top: "37px",
                width: "17px",
              }}
            />
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginLeft: "24px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: FONT_FAMILY,
                fontSize: "30px",
                fontWeight: 700,
                letterSpacing: "2px",
              }}
            >
              {SITE_NAME}
            </div>
            <div
              style={{
                color: ACCENT_TEXT,
                display: "flex",
                fontSize: "16px",
                letterSpacing: "6px",
                marginTop: "4px",
              }}
            >
              NIGHTSTACK
            </div>
          </div>
        </div>

        {category === "" ? null : (
          <div
            style={{
              border: `2px solid ${ACCENT_TEXT}`,
              borderRadius: "999px",
              color: ACCENT_TEXT,
              display: "flex",
              fontFamily: FONT_FAMILY,
              fontSize: "22px",
              padding: "8px 22px",
            }}
          >
            {category}
          </div>
        )}
      </div>

      <div
        style={{
          borderLeft: `6px solid ${ACCENT}`,
          display: "flex",
          flexDirection: "column",
          marginTop: "20px",
          maxHeight: `${MIDDLE_MAX_HEIGHT}px`,
          overflow: "hidden",
          paddingLeft: "30px",
          width: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: FONT_FAMILY,
            fontSize: `${titleSize}px`,
            fontWeight: 700,
            letterSpacing: "1px",
            lineHeight: 1.22,
          }}
        >
          {title}
        </div>
        <div
          style={{
            color: "#c9c9d6",
            display: "flex",
            fontFamily: FONT_FAMILY,
            fontSize: "24px",
            lineHeight: 1.45,
            marginTop: "20px",
          }}
        >
          {description}
        </div>
      </div>

      <div
        style={{
          alignItems: "center",
          display: "flex",
          fontSize: "22px",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        <div
          style={{
            color: ACCENT_TEXT,
            display: "flex",
            fontFamily: FONT_FAMILY,
          }}
        >
          {date === "" ? SITE_TITLE : date}
        </div>
        <div style={{ color: "#8a8a99", display: "flex" }}>{host}</div>
      </div>
    </div>,
    {
      ...SIZE,
      fonts: [
        {
          data: font,
          name: FONT_FAMILY,
          style: "normal",
          weight: 400,
        },
        {
          data: font,
          name: FONT_FAMILY,
          style: "normal",
          weight: 700,
        },
      ],
      headers: {
        "cache-control":
          "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
};

export { GET };
