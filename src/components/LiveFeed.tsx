import React, { useRef, useState, useEffect } from 'react';
import { SkeletonOverlay } from './SkeletonOverlay';
import { Camera, Maximize2, ShieldAlert, Wifi, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-webgl';
import * as poseDetection from '@tensorflow-models/pose-detection';
import { useDetection } from '../hooks/useDetection';

export const LiveFeed: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [poses, setPoses] = useState<any[][] | null>(null);
  const [detectionStatus, setDetectionStatus] = useState<'searching' | 'stable'>('searching');
  const [subjectCount, setSubjectCount] = useState(0);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const detectorRef = useRef<poseDetection.PoseDetector | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const initOnceRef = useRef(false);
  const detection = useDetection();

  const csiInferredPoses = React.useMemo(() => {
    if (detection.status === 'No Human' || detection.status === 'Connecting…' || detection.status === 'Calibrating') return null;
    const isMoving = detection.status === 'Human Movement' || detection.activity === 'Walking';
    const base = [
      { x: 0.5, y: 0.18, score: 0.9 },
      { x: 0.47, y: 0.16, score: 0.7 },
      { x: 0.53, y: 0.16, score: 0.7 },
      { x: 0.45, y: 0.17, score: 0.6 },
      { x: 0.55, y: 0.17, score: 0.6 },
      { x: 0.44, y: 0.30, score: 0.9 },
      { x: 0.56, y: 0.30, score: 0.9 },
      { x: 0.40, y: 0.44, score: 0.8 },
      { x: 0.60, y: 0.44, score: 0.8 },
      { x: 0.38, y: 0.58, score: 0.75 },
      { x: 0.62, y: 0.58, score: 0.75 },
      { x: 0.46, y: 0.56, score: 0.9 },
      { x: 0.54, y: 0.56, score: 0.9 },
      { x: 0.46, y: 0.74, score: 0.85 },
      { x: 0.54, y: 0.74, score: 0.85 },
      { x: 0.46, y: 0.92, score: 0.85 },
      { x: 0.54, y: 0.92, score: 0.85 },
    ];
    if (!isMoving) return [base];
    const phase = (detection.packet_count % 20) / 20;
    const swing = Math.sin(phase * Math.PI * 2) * 0.04;
    return [base.map((kp, idx) => {
      if (idx === 7 || idx === 9) return { ...kp, x: kp.x - swing };
      if (idx === 8 || idx === 10) return { ...kp, x: kp.x + swing };
      if (idx === 13 || idx === 15) return { ...kp, x: kp.x + swing, y: kp.y + Math.abs(swing) * 0.5 };
      if (idx === 14 || idx === 16) return { ...kp, x: kp.x - swing, y: kp.y + Math.abs(swing) * 0.5 };
      return kp;
    })];
  }, [detection.status, detection.activity, detection.packet_count]);

  useEffect(() => {
    if (initOnceRef.current) return;
    initOnceRef.current = true;

    const initDetector = async () => {
      try {
        await tf.setBackend('webgl');
        await tf.ready();
        const model = poseDetection.SupportedModels.MoveNet;
        const detectorConfig = {
          modelType: poseDetection.movenet.modelType.MULTIPOSE_LIGHTNING,
          enableTracking: true
        };
        detectorRef.current = await poseDetection.createDetector(model, detectorConfig);
        setIsLoading(false);
      } catch (err) {
        console.error('TF Error:', err);
        setError('Failed to initialize AI model');
      }
    };

    const setupCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: 640, height: 480 },
          audio: false
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        console.error('Camera Error:', err);
        setError('Camera access denied or unavailable');
      }
    };

    initDetector();
    setupCamera();

    const updateDimensions = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight
        });
      }
    };
    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    
    return () => {
      window.removeEventListener('resize', updateDimensions);
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    let animationFrameId: number;
    const runDetection = async () => {
      if (detectorRef.current && videoRef.current && videoRef.current.readyState >= 2) {
        const detectedPoses = await detectorRef.current.estimatePoses(videoRef.current);
        
        // Filter poses by confidence
        const validPoses = detectedPoses.filter(p => (p.score || 0) > 0.3);
        setSubjectCount(validPoses.length);

        if (validPoses.length > 0) {
          // Normalize keypoints for all detected poses
          const normalizedPoses = validPoses.map(pose => 
            pose.keypoints.map(kp => ({
              ...kp,
              x: kp.x / 640,
              y: kp.y / 480
            }))
          );
          setPoses(normalizedPoses);
          setDetectionStatus('stable');
        } else {
          setPoses(null);
          setDetectionStatus('searching');
        }
      }
      animationFrameId = requestAnimationFrame(runDetection);
    };

    if (!isLoading) {
      runDetection();
    }
    return () => cancelAnimationFrame(animationFrameId);
  }, [isLoading]);

  return (
    <div className="relative flex flex-col h-full bg-[#0a0a0a] border border-[#1a1a1a] overflow-hidden group">
      {/* Header Info */}
      <div className="absolute top-0 left-0 right-0 z-20 p-4 flex justify-between items-start pointer-events-none">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md px-3 py-1 border border-[#00f3ff]/20 rounded-sm">
            <div className={`w-2 h-2 rounded-full ${isLoading ? 'bg-yellow-500' : 'bg-[#00f3ff]'} animate-pulse`} />
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#00f3ff]">
              {isLoading ? 'Booting...' : 'REC: STREAM_LIVE'}
            </span>
          </div>
          <div className="text-[10px] font-mono text-white/40 px-3 uppercase tracking-wider flex items-center gap-4">
            <span>UTC: {new Date().toISOString().split('T')[1].slice(0, 8)}</span>
            <span className="text-[#00f3ff]/60 border-l border-white/10 pl-4 uppercase">Subjects: {subjectCount}</span>
          </div>
        </div>
      </div>

      {/* Main Viewport */}
      <div 
        ref={containerRef}
        className="relative flex-1 overflow-hidden bg-black"
      >
        {isLoading && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black gap-4">
            <Loader2 className="w-8 h-8 text-[#00f3ff] animate-spin" />
            <span className="text-xs font-mono text-[#00f3ff] animate-pulse tracking-widest uppercase">Initializing Neural Link...</span>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black gap-4 p-8 text-center">
            <ShieldAlert className="w-12 h-12 text-red-500" />
            <span className="text-sm font-mono text-red-500 uppercase tracking-widest">{error}</span>
            <p className="text-[10px] font-mono text-white/40 max-w-md">Ensure camera permissions are granted and no other application is using the sensor.</p>
          </div>
        )}

        {/* Video Feed */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover grayscale brightness-50 opacity-40 mirror"
          style={{ transform: 'scaleX(-1)' }}
        />
        
        {/* CRT Scanline Effect */}
        <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%] z-10" />

        {/* HUD Elements */}
        <div className="absolute inset-0 border-[20px] border-transparent pointer-events-none z-20">
          <div className="absolute top-0 left-0 w-8 h-8 border-t border-l border-[#00f3ff]" />
          <div className="absolute top-0 right-0 w-8 h-8 border-t border-r border-[#00f3ff]" />
          <div className="absolute bottom-0 left-0 w-8 h-8 border-b border-l border-[#00f3ff]" />
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b border-r border-[#00f3ff]" />
        </div>

        {/* Skeleton Layer */}
        <div className="absolute inset-0 z-20" style={{ transform: 'scaleX(-1)' }}>
          <SkeletonOverlay 
            poses={poses ?? csiInferredPoses}
            containerWidth={dimensions.width} 
            containerHeight={dimensions.height} 
          />
        </div>

        {/* Target Details (for primary subject) */}
        {poses && poses.length > 0 && (
          <motion.div 
            initial={false}
            animate={{ 
              x: (1 - (poses[0][0]?.x || 0.5)) * dimensions.width + 20, 
              y: (poses[0][0]?.y || 0.5) * dimensions.height - 120 
            }}
            className="absolute z-20 pointer-events-none select-none"
          >
            <div className="flex flex-col gap-2 bg-black/60 backdrop-blur-xl p-3 border border-[#00f3ff]/40 rounded-sm w-48 shadow-[0_0_20px_rgba(0,243,255,0.1)]">
               <div className="flex justify-between items-center border-b border-white/10 pb-1 mb-1">
                 <span className="text-[10px] font-mono text-[#00f3ff]">PRIMARY_TARGET</span>
                 <span className="text-[10px] font-mono text-green-500 uppercase">Active</span>
               </div>
               <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                 <span className="text-[9px] font-mono text-white/40 uppercase">Total:</span>
                 <span className="text-[10px] font-mono text-white/80">{subjectCount} Subjects</span>
                 <span className="text-[9px] font-mono text-white/40 uppercase">Feed:</span>
                 <span className="text-[10px] font-mono text-white/80">Standard</span>
                 <span className="text-[9px] font-mono text-white/40 uppercase">Confidence:</span>
                 <span className="text-[10px] font-mono text-[#00f3ff]">{(poses[0][0]?.score * 100 || 0).toFixed(1)}%</span>
               </div>
            </div>
            <div className="w-px h-12 bg-gradient-to-t from-[#00f3ff] to-transparent ml-2" />
          </motion.div>
        )}
      </div>

      {/* Footer Controls */}
      <div className="p-4 bg-[#0a0a0a] border-t border-[#1a1a1a] flex gap-4 items-center overflow-x-auto whitespace-nowrap">
        <div className="flex items-center gap-2 group cursor-pointer">
          <div className="p-2 bg-white/5 border border-white/10 rounded-sm group-hover:bg-[#00f3ff]/10 group-hover:border-[#00f3ff]/30">
            <Camera className="w-4 h-4 text-[#00f3ff]" />
          </div>
          <span className="text-[10px] font-mono text-white/60 group-hover:text-white uppercase tracking-wider">Node_Active</span>
        </div>
        <div className="flex items-center gap-2 group cursor-pointer opacity-40 hover:opacity-100 transition-opacity">
          <div className="p-2 bg-white/5 border border-white/10 rounded-sm">
            <Wifi className="w-4 h-4 text-white" />
          </div>
          <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider">Relay_Primary</span>
        </div>
        <div className="flex items-center gap-2 group cursor-pointer opacity-40 hover:opacity-100 transition-opacity">
          <div className="p-2 bg-white/5 border border-white/10 rounded-sm">
            <ShieldAlert className="w-4 h-4 text-white" />
          </div>
          <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider">Alert_System</span>
        </div>
      </div>
    </div>
  );
};
