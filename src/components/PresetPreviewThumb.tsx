import { useMemo } from "react";
import {
  computePresetPreviewGeometry,
  type BordePreset,
} from "../engine/presets";

interface PresetPreviewThumbProps {
  preset: BordePreset;
}

const PHOTO_PLACEHOLDER_TONES = ["#8B9099", "#9A9389", "#7F8A8C"];

export function PresetPreviewThumb({ preset }: PresetPreviewThumbProps) {
  const geom = useMemo(() => computePresetPreviewGeometry(preset), [preset]);
  const { canvasWidth, canvasHeight, backgroundColor, family, paperColor } =
    geom;

  return (
    <div className="preset-thumb-stage" aria-hidden="true">
      <svg
        className="preset-thumb-svg"
        viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <rect
          x={0}
          y={0}
          width={canvasWidth}
          height={canvasHeight}
          fill={backgroundColor}
        />

        {geom.panes.map((pane, idx) => {
          const fillTone =
            PHOTO_PLACEHOLDER_TONES[idx % PHOTO_PLACEHOLDER_TONES.length];
          const { cardRect, photoRect, sprockets } = pane;

          return (
            <g key={idx}>
              {family === "paper-card" && (
                <>
                  <rect
                    x={cardRect.x + canvasWidth * 0.008}
                    y={cardRect.y + canvasWidth * 0.014}
                    width={cardRect.width}
                    height={cardRect.height}
                    rx={Math.max(4, pane.cornerRadiusPx)}
                    fill="rgba(0,0,0,0.16)"
                  />
                  <rect
                    x={cardRect.x}
                    y={cardRect.y}
                    width={cardRect.width}
                    height={cardRect.height}
                    rx={Math.max(4, pane.cornerRadiusPx)}
                    fill={paperColor}
                    stroke="rgba(0,0,0,0.08)"
                    strokeWidth={Math.max(2, canvasWidth * 0.003)}
                  />
                </>
              )}

              {family === "film-strip" && (
                <>
                  <rect
                    x={cardRect.x}
                    y={cardRect.y}
                    width={cardRect.width}
                    height={cardRect.height}
                    fill={paperColor}
                  />
                  {sprockets.map((hole, hIdx) => (
                    <rect
                      key={hIdx}
                      x={hole.x}
                      y={hole.y}
                      width={hole.width}
                      height={hole.height}
                      rx={Math.max(1, hole.height * 0.2)}
                      fill={backgroundColor}
                    />
                  ))}
                </>
              )}

              <rect
                x={photoRect.x}
                y={photoRect.y}
                width={photoRect.width}
                height={photoRect.height}
                fill={fillTone}
              />

              {family === "gallery" && geom.keylinePx > 0 && (
                <rect
                  x={photoRect.x}
                  y={photoRect.y}
                  width={photoRect.width}
                  height={photoRect.height}
                  fill="none"
                  stroke={geom.keylineColor}
                  strokeWidth={Math.max(6, geom.keylinePx * 5)}
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
