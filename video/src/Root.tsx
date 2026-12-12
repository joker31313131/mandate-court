import React from "react";
import {Composition} from "remotion";
import {MandateCourt} from "./MandateCourt";

export const Root: React.FC = () => (
  <Composition
    id="MandateCourt"
    component={MandateCourt}
    durationInFrames={1260}
    fps={30}
    width={1080}
    height={1920}
  />
);
