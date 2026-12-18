"use client";

import { CoffeeCup, CookieJar, Radio } from "./CounterProps";
import { DeskBell, DeskLamp, RobotVacuum, WallClock, WigglePlant, WindowBlinds } from "./RoomProps";

export function CafeProps() {
  return (
    <group name="clickable-props">
      <CoffeeCup />
      <Radio />
      <CookieJar />
      <WigglePlant />
      <DeskBell />
      <DeskLamp />
      <RobotVacuum />
      <WallClock />
      <WindowBlinds />
    </group>
  );
}
