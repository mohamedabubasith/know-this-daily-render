import React from "react";
import { Composition, registerRoot } from "remotion";
import { KallanaiShort, KALLANAI_FRAMES } from "./videos/kallanai/Kallanai";

const Root: React.FC = () => <Composition id="KallanaiShort" component={KallanaiShort} durationInFrames={KALLANAI_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);
