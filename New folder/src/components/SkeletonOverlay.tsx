import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';

interface Point {
  x: number;
  y: number;
}

interface Keypoint {
  x: number;
  y: number;
  score?: number;
}

interface SkeletonProps {
  poses: Keypoint[][] | null;
  containerWidth: number;
  containerHeight: number;
}

export const SkeletonOverlay: React.FC<SkeletonProps> = ({ 
  poses,
  containerWidth, 
  containerHeight 
}) => {
  if (!poses || poses.length === 0) return null;

  return (
    <svg 
      className="absolute inset-0 w-full h-full pointer-events-none"
      viewBox="0 0 100 100" 
      preserveAspectRatio="none"
    >
      <defs>
        <filter id="glow">
          <feGaussianBlur stdDeviation="0.4" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>

      {poses.map((keypoints, poseIdx) => {
        // Scale keypoints to percentage
        const getPoint = (index: number) => {
          const kp = keypoints[index];
          if (!kp || (kp.score && kp.score < 0.3)) return null;
          return { x: kp.x * 100, y: kp.y * 100 };
        };

        const nose = getPoint(0);
        const lShoulder = getPoint(5);
        const rShoulder = getPoint(6);
        const lElbow = getPoint(7);
        const rElbow = getPoint(8);
        const lWrist = getPoint(9);
        const rWrist = getPoint(10);
        const lHip = getPoint(11);
        const rHip = getPoint(12);
        const lKnee = getPoint(13);
        const rKnee = getPoint(14);
        const lAnkle = getPoint(15);
        const rAnkle = getPoint(16);

        const poseBones: [Point, Point][] = [];
        if (nose && lShoulder) poseBones.push([nose, lShoulder]);
        if (nose && rShoulder) poseBones.push([nose, rShoulder]);
        if (lShoulder && rShoulder) poseBones.push([lShoulder, rShoulder]);
        if (lShoulder && lElbow) poseBones.push([lShoulder, lElbow]);
        if (lElbow && lWrist) poseBones.push([lElbow, lWrist]);
        if (rShoulder && rElbow) poseBones.push([rShoulder, rElbow]);
        if (rElbow && rWrist) poseBones.push([rElbow, rWrist]);
        if (lShoulder && lHip) poseBones.push([lShoulder, lHip]);
        if (rShoulder && rHip) poseBones.push([rShoulder, rHip]);
        if (lHip && rHip) poseBones.push([lHip, rHip]);
        if (lHip && lKnee) poseBones.push([lHip, lKnee]);
        if (lKnee && lAnkle) poseBones.push([lKnee, lAnkle]);
        if (rHip && rKnee) poseBones.push([rHip, rKnee]);
        if (rKnee && rAnkle) poseBones.push([rKnee, rAnkle]);

        const poseJoints = [
          nose, lShoulder, rShoulder, lElbow, rElbow, lWrist, rWrist,
          lHip, rHip, lKnee, rKnee, lAnkle, rAnkle
        ].filter((j): j is Point => j !== null);

        return (
          <React.Fragment key={`pose-${poseIdx}`}>
            {/* Bones */}
            {poseBones.map((bone, i) => (
              <motion.line
                key={`bone-${poseIdx}-${i}`}
                initial={false}
                animate={{
                  x1: `${bone[0].x}%`,
                  y1: `${bone[0].y}%`,
                  x2: `${bone[1].x}%`,
                  y2: `${bone[1].y}%`,
                }}
                transition={{ type: 'spring', damping: 25, stiffness: 150 }}
                stroke="#00f3ff"
                strokeWidth="0.8"
                filter="url(#glow)"
                strokeLinecap="round"
              />
            ))}

            {/* Joints */}
            {poseJoints.map((joint, i) => (
              <motion.circle
                key={`joint-${poseIdx}-${i}`}
                animate={{
                  cx: `${joint.x}%`,
                  cy: `${joint.y}%`,
                }}
                transition={{ type: 'spring', damping: 20, stiffness: 180 }}
                r="1.2"
                fill="#00f3ff"
                filter="url(#glow)"
              />
            ))}
          </React.Fragment>
        );
      })}
      
      {/* Scanning lines */}
      <motion.rect
        width="100"
        height="0.2"
        fill="rgba(0, 243, 255, 0.2)"
        animate={{
          y: [0, 100, 0]
        }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: "linear"
        }}
      />
    </svg>
  );
};
