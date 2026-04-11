import { PanelExtensionContext } from "@foxglove/extension";
import { produce } from "immer";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { PanelState } from "./useSettingsPanel";

const SPEED_ADJUST_FACTOR = 0.1; // 10% per keystroke
const SPEED_ADJUST_KEYS = new Set(["p", "/", "'", ";"]);

export function useKeyboardControl(
  context: PanelExtensionContext,
  state: PanelState,
  setState: React.Dispatch<React.SetStateAction<PanelState>>,
): {
  pressedKeys: Set<string>;
} {
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(() => new Set());
  const prevTopic = useRef<string | undefined>();
  const prevPressedKeysSize = useRef<number>(0);

  // meters per second
  const linearSpeed = useMemo(() => state.data.linearSpeedMeter, [state.data.linearSpeedMeter]);

  // radians per second
  const angularSpeed = useMemo(() => state.data.angularSpeedRad, [state.data.angularSpeedRad]);

  // Advertise the publish topic
  useEffect(() => {
    const isTopicChanged = prevTopic.current !== state.data.targetTopic;

    // Unadvertise previous topic if it changed
    if (isTopicChanged && prevTopic.current) {
      context.unadvertise?.(prevTopic.current);
    }

    // Advertise new topic
    if (state.data.targetTopic) {
      context.advertise?.(state.data.targetTopic, "geometry_msgs/msg/Twist");
      prevTopic.current = state.data.targetTopic;
    }

    return () => {
      if (state.data.targetTopic) {
        context.unadvertise?.(state.data.targetTopic);
      }
    };
  }, [context, state.data.targetTopic]);

  // Speed adjustment handler (one-shot on keydown, no repeat)
  const handleSpeedAdjust = useCallback(
    (key: string) => {
      setState(
        produce((draft) => {
          if (key === "p") {
            draft.data.linearSpeedMeter *= 1 + SPEED_ADJUST_FACTOR;
          } else if (key === "/") {
            draft.data.linearSpeedMeter *= 1 - SPEED_ADJUST_FACTOR;
          } else if (key === "'") {
            draft.data.angularSpeedRad *= 1 + SPEED_ADJUST_FACTOR;
          } else if (key === ";") {
            draft.data.angularSpeedRad *= 1 - SPEED_ADJUST_FACTOR;
          }
        }),
      );
    },
    [setState],
  );

  // Handle keydown and keyup events
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!state.data.enabled) {
        return;
      }

      // Prevent key repeat events
      if (event.repeat) {
        return;
      }

      const key = event.key;

      // Spacebar — stop: publish zero velocity and clear all movement keys
      if (key === " ") {
        event.preventDefault();
        if (state.data.targetTopic) {
          context.publish?.(state.data.targetTopic, {
            linear: { x: 0.0, y: 0.0, z: 0.0 },
            angular: { x: 0.0, y: 0.0, z: 0.0 },
          });
        }
        // Keep spacebar in pressedKeys while held for visual feedback
        setPressedKeys(new Set([" "]));
        prevPressedKeysSize.current = 0;
        return;
      }

      // Speed adjustment keys (case-sensitive, one-shot action + visual feedback while held)
      if (SPEED_ADJUST_KEYS.has(key)) {
        handleSpeedAdjust(key);
        setPressedKeys((prev) => {
          const newKeys = new Set(prev);
          newKeys.add(key);
          return newKeys;
        });
        return;
      }

      const lowerKey = key.toLowerCase();
      if (!"qweasduiojkl".includes(lowerKey)) {
        return;
      }

      setPressedKeys((prev) => {
        const newKeys = new Set(prev);
        newKeys.add(lowerKey);

        prevPressedKeysSize.current = newKeys.size;

        return newKeys;
      });
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (!state.data.enabled) {
        return;
      }

      const key = event.key;

      // Release spacebar
      if (key === " ") {
        setPressedKeys((prev) => {
          const newKeys = new Set(prev);
          newKeys.delete(" ");
          return newKeys;
        });
        return;
      }

      // Release speed adjustment keys
      if (SPEED_ADJUST_KEYS.has(key)) {
        setPressedKeys((prev) => {
          const newKeys = new Set(prev);
          newKeys.delete(key);
          return newKeys;
        });
        return;
      }

      // Release movement keys
      const lowerKey = key.toLowerCase();
      if ("qweasduiojkl".includes(lowerKey)) {
        setPressedKeys((prev) => {
          const newKeys = new Set(prev);
          newKeys.delete(lowerKey);
          prevPressedKeysSize.current = newKeys.size;
          return newKeys;
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [state.data.enabled, state.data.targetTopic, context, handleSpeedAdjust]);

  // Publish Twist messages based on pressed keys
  useEffect(() => {
    let twistMessage = {
      linear: {
        x: 0.0,
        y: 0.0,
        z: 0.0,
      },
      angular: {
        x: 0.0,
        y: 0.0,
        z: 0.0,
      },
    };

    // Accumulate linear velocity changes from all pressed keys
    // Map keyboard controls to movement:
    // w/s: forward/backward (x-axis), a/d: left/right (y-axis), q/e: up/down (z-axis)
    pressedKeys.forEach((k) => {
      if (k === "w") {
        twistMessage.linear.x += linearSpeed;
      } else if (k === "s") {
        twistMessage.linear.x -= linearSpeed;
      } else if (k === "a") {
        twistMessage.linear.y += linearSpeed;
      } else if (k === "d") {
        twistMessage.linear.y -= linearSpeed;
      } else if (k === "q") {
        twistMessage.linear.z += linearSpeed;
      } else if (k === "e") {
        twistMessage.linear.z -= linearSpeed;
      }
    });

    // Accumulate angular velocity changes from all pressed keys
    // u/o: roll left/right, i/k: pitch up/down, j/l: yaw left/right
    pressedKeys.forEach((k) => {
      if (k === "u") {
        twistMessage.angular.x += angularSpeed;
      } else if (k === "o") {
        twistMessage.angular.x -= angularSpeed;
      } else if (k === "i") {
        twistMessage.angular.y -= angularSpeed;
      } else if (k === "k") {
        twistMessage.angular.y += angularSpeed;
      } else if (k === "j") {
        twistMessage.angular.z += angularSpeed;
      } else if (k === "l") {
        twistMessage.angular.z -= angularSpeed;
      }
    });

    if (!state.data.targetTopic) {
      return;
    }

    // Send zero velocity Twist message if all keys are released
    if (pressedKeys.size === 0 && prevPressedKeysSize.current > 0) {
      twistMessage = {
        linear: { x: 0.0, y: 0.0, z: 0.0 },
        angular: { x: 0.0, y: 0.0, z: 0.0 },
      };
    }
    context.publish?.(state.data.targetTopic, twistMessage);
  }, [pressedKeys, linearSpeed, angularSpeed, state.data.targetTopic, context]);

  return {
    pressedKeys,
  };
}
