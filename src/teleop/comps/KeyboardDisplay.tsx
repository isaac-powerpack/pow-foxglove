import { Group, Layer, Rect, Text } from "react-konva";

import { Key, palette as keyPalette } from "./Key";
import { useCanvasStore } from "../../lib/comps/Canvas";

const keyDescription: Record<string, string> = {
  // Position keys
  w: "Forward",
  s: "Backward",
  a: "Left",
  d: "Right",
  q: "Up",
  e: "Down",
  // Orientation keys
  u: "Roll Left",
  o: "Roll Right",
  i: "Pitch Up",
  k: "Pitch Down",
  j: "Yaw Left",
  l: "Yaw Right",
};

/** Renders a small keyboard-styled key cap (rounded rect + centered label) */
function MiniKey({
  label,
  x,
  y,
  size,
  theme,
  isPressed = false,
}: {
  label: string;
  x: number;
  y: number;
  size: number;
  theme: "light" | "dark";
  isPressed?: boolean;
}): React.ReactElement {
  const style = isPressed ? keyPalette(theme).key.pressed : keyPalette(theme).key.default;
  const textColor = isPressed ? keyPalette(theme).text.pressed : keyPalette(theme).text.default;
  const cornerRadius = size * 0.2;
  const fontSize = size * 0.5;

  return (
    <Group x={x} y={y}>
      <Rect
        width={size}
        height={size}
        cornerRadius={cornerRadius}
        fill={style.fill}
        stroke={style.stroke}
        strokeWidth={style.strokeWidth}
      />
      <Text
        text={label}
        fontSize={fontSize}
        fontStyle="bold"
        fill={textColor}
        width={size}
        height={size}
        align="center"
        verticalAlign="middle"
      />
    </Group>
  );
}

interface KeyboardDisplayLayerProps {
  theme: "light" | "dark";
  pressedKeys: Set<string> | null;
  isShowDesc?: boolean;
  isEnabled?: boolean;
}

export function KeyboardDisplayLayer({
  theme,
  pressedKeys,
  isShowDesc = true,
  isEnabled = true,
}: KeyboardDisplayLayerProps): React.ReactElement {
  const {
    dimensions: { width, height },
  } = useCanvasStore();

  // Scale based on available width - aim for ~70% of width for 2 columns
  const scale = Math.min(width / 600, 1.5); // Max scale of 1.5x
  const keySize = 60 * scale;
  const keySpacing = 10 * scale;
  const columnSpacing = 80 * scale;

  // Calculate total layout dimensions
  const columnWidth = 3 * keySize + 2 * keySpacing; // 3 keys with 2 gaps

  // Center the layout horizontally and vertically
  const startX = width / 2 - columnWidth - columnSpacing / 2;
  const startY = height / 2 - keySize;
  // Define keyboard layout for position keys (Q W E / A S D)
  const positionLayout = [
    ["q", "w", "e"],
    ["a", "s", "d"],
  ];

  // Define keyboard layout for orientation keys (U I O / J K L)
  const orientationLayout = [
    ["u", "i", "o"],
    ["j", "k", "l"],
  ];

  const renderKeyboard = (layout: string[][], offsetX: number) => {
    return layout.map((row, rowIndex) => {
      const rowOffset = 0;
      return row.map((key, colIndex) => (
        <Key
          key={key}
          keyLabel={key}
          isPressed={pressedKeys?.has(key) ?? false}
          x={offsetX + rowOffset + colIndex * (keySize + keySpacing)}
          y={startY + rowIndex * (keySize + keySpacing)}
          size={keySize}
          desc={keyDescription[key] ?? undefined}
          descPosition={rowIndex === 0 ? "top" : "bottom"}
          isShowDesc={isShowDesc}
          theme={theme}
          isEnabled={isEnabled}
        />
      ));
    });
  };

  const textFill = isEnabled ? keyPalette(theme).text.description : keyPalette(theme).text.disabled;

  // Mini key dimensions for the speed guide section
  const miniKeySize = 22 * scale;
  const miniKeyGap = 6 * scale;
  const guideFontSize = 12 * scale;
  const guideLineHeight = miniKeySize + 10 * scale;
  const guideStartY = startY + 2 * (keySize + keySpacing) + 40 * scale;
  const linearDesc = "increase / decrease linear speed ±10%";
  const angularDesc = "increase / decrease angular speed ±10%";

  // Both guide rows left-aligned to the same startX anchor
  const guideRowX = startX;

  return (
    <Layer>
      {/* Position keys - First column */}
      {renderKeyboard(positionLayout, startX)}

      {/* Orientation keys - Second column */}
      {renderKeyboard(orientationLayout, startX + columnWidth + columnSpacing)}

      {isShowDesc && (
        <>
          <Text
            text={"Position".toUpperCase()}
            fontSize={14 * scale}
            fill={textFill}
            width={columnWidth}
            align="center"
            y={startY - 54 * scale}
            x={startX}
          />
          <Text
            text={"Orientation".toUpperCase()}
            fontSize={14 * scale}
            fill={textFill}
            width={columnWidth}
            align="center"
            y={startY - 54 * scale}
            x={startX + columnWidth + columnSpacing}
          />

          {/* Speed guide — spacebar stop row (first) */}
          <Group y={guideStartY}>
            {(() => {
              const isSpacePressed = pressedKeys?.has(" ") ?? false;
              const spaceKeyStyle = isSpacePressed
                ? keyPalette(theme).key.pressed
                : keyPalette(theme).key.default;
              const spaceTextColor = isSpacePressed
                ? keyPalette(theme).text.pressed
                : keyPalette(theme).text.default;
              return (
                <>
                  <Rect
                    x={guideRowX}
                    y={0}
                    width={miniKeySize * 3 + miniKeyGap * 2}
                    height={miniKeySize}
                    cornerRadius={miniKeySize * 0.2}
                    fill={spaceKeyStyle.fill}
                    stroke={spaceKeyStyle.stroke}
                    strokeWidth={spaceKeyStyle.strokeWidth}
                  />
                  <Text
                    text="SPACE"
                    fontSize={miniKeySize * 0.45}
                    fontStyle="bold"
                    fill={spaceTextColor}
                    width={miniKeySize * 3 + miniKeyGap * 2}
                    height={miniKeySize}
                    align="center"
                    verticalAlign="middle"
                    x={guideRowX}
                    y={0}
                  />
                </>
              );
            })()}
            <Text
              text="stop or brake"
              fontSize={guideFontSize}
              fill={textFill}
              x={guideRowX + miniKeySize * 3 + miniKeyGap * 2 + miniKeyGap * 2}
              y={(miniKeySize - guideFontSize) / 2}
            />
          </Group>

          {/* Speed guide — linear speed row */}
          <Group y={guideStartY + guideLineHeight}>
            <MiniKey label="p" x={guideRowX} y={0} size={miniKeySize} theme={theme} isPressed={pressedKeys?.has("p") ?? false} />
            <Text
              text="or"
              fontSize={guideFontSize}
              fill={textFill}
              x={guideRowX + miniKeySize + miniKeyGap}
              y={(miniKeySize - guideFontSize) / 2}
            />
            <MiniKey
              label="/"
              x={guideRowX + miniKeySize + miniKeyGap + guideFontSize * 1.2 + miniKeyGap}
              y={0}
              size={miniKeySize}
              theme={theme}
              isPressed={pressedKeys?.has("/") ?? false}
            />
            <Text
              text={linearDesc}
              fontSize={guideFontSize}
              fill={textFill}
              x={guideRowX + miniKeySize + miniKeyGap + guideFontSize * 1.2 + miniKeyGap + miniKeySize + miniKeyGap * 2}
              y={(miniKeySize - guideFontSize) / 2}
            />
          </Group>

          {/* Speed guide — angular speed row */}
          <Group y={guideStartY + guideLineHeight * 2}>
            <MiniKey label="'" x={guideRowX} y={0} size={miniKeySize} theme={theme} isPressed={pressedKeys?.has("'") ?? false} />
            <Text
              text="or"
              fontSize={guideFontSize}
              fill={textFill}
              x={guideRowX + miniKeySize + miniKeyGap}
              y={(miniKeySize - guideFontSize) / 2}
            />
            <MiniKey
              label=";"
              x={guideRowX + miniKeySize + miniKeyGap + guideFontSize * 1.2 + miniKeyGap}
              y={0}
              size={miniKeySize}
              theme={theme}
              isPressed={pressedKeys?.has(";") ?? false}
            />
            <Text
              text={angularDesc}
              fontSize={guideFontSize}
              fill={textFill}
              x={guideRowX + miniKeySize + miniKeyGap + guideFontSize * 1.2 + miniKeyGap + miniKeySize + miniKeyGap * 2}
              y={(miniKeySize - guideFontSize) / 2}
            />
          </Group>
        </>
      )}
    </Layer>
  );
}
