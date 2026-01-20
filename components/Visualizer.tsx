import React, { useEffect, useRef } from 'react';
import { AgentStatus } from '../types';

interface VisualizerProps {
  status: AgentStatus;
  analyser?: AnalyserNode;
}

const Visualizer: React.FC<VisualizerProps> = ({ status, analyser }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas dimensions
    canvas.width = 300;
    canvas.height = 100;

    const bufferLength = analyser ? analyser.frequencyBinCount : 0;
    const dataArray = analyser ? new Uint8Array(bufferLength) : new Uint8Array(0);

    const draw = () => {
      requestRef.current = requestAnimationFrame(draw);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Base line
      const centerY = canvas.height / 2;
      
      if (status === AgentStatus.DISCONNECTED) {
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, centerY);
        ctx.lineTo(canvas.width, centerY);
        ctx.stroke();
        return;
      }

      if (analyser) {
        analyser.getByteTimeDomainData(dataArray);
      }

      ctx.lineWidth = 2;
      
      // Determine color based on status
      if (status === AgentStatus.SPEAKING) {
        ctx.strokeStyle = '#3b82f6'; // Blue
        ctx.shadowColor = '#3b82f6';
      } else if (status === AgentStatus.PROCESSING) {
        ctx.strokeStyle = '#a855f7'; // Purple
        ctx.shadowColor = '#a855f7';
      } else if (status === AgentStatus.ERROR) {
        ctx.strokeStyle = '#ef4444'; // Red
        ctx.shadowColor = '#ef4444';
      } else {
        ctx.strokeStyle = '#10b981'; // Green (Listening/Connected)
        ctx.shadowColor = '#10b981';
      }
      
      ctx.shadowBlur = 10;
      ctx.beginPath();

      const sliceWidth = canvas.width * 1.0 / (bufferLength || 100);
      let x = 0;

      if (!analyser || status === AgentStatus.CONNECTING) {
        // Sine wave animation when no audio analysis but active
        const time = Date.now() / 200;
        for (let i = 0; i < canvas.width; i++) {
            const v = Math.sin((i / 20) + time) * (status === AgentStatus.CONNECTING ? 5 : 2);
            const y = centerY + v;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            x += 1;
        }
      } else {
        // Real audio visualization
        for (let i = 0; i < bufferLength; i++) {
          const v = dataArray[i] / 128.0;
          const y = v * centerY;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }

          x += sliceWidth;
        }
      }

      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    draw();

    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [status, analyser]);

  return (
    <div className="relative w-[300px] h-[100px] bg-black/20 rounded-lg overflow-hidden border border-white/5 backdrop-blur-sm">
      <canvas ref={canvasRef} className="w-full h-full" />
    </div>
  );
};

export default Visualizer;
