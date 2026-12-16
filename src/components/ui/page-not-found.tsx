import { useEffect, useRef, useState } from "react";
import Flow from "./Flow";

// Combined component for 404 page
export default function NotFoundPage() {
  const [motionReady, setMotionReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visibilityTimer = 0;

    const updateMotionPreference = () => {
      window.clearTimeout(visibilityTimer);
      setReducedMotion(preference.matches);
      setMotionReady(true);
      if (preference.matches) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
        visibilityTimer = window.setTimeout(() => setIsVisible(true), 1200);
      }
    };

    updateMotionPreference();
    preference.addEventListener("change", updateMotionPreference);
    return () => {
      window.clearTimeout(visibilityTimer);
      preference.removeEventListener("change", updateMotionPreference);
    };
  }, []);

  return (
    <div
      className={`page-not-found-root relative flex h-[100svh] min-h-[560px] w-full items-center justify-center overflow-x-hidden transition-colors duration-100 ${
        isVisible || reducedMotion ? "bg-white" : "bg-navy"
      }`}
    >
      <MessageDisplay isVisible={isVisible || reducedMotion} />
      {motionReady && !reducedMotion && (
        <>
          <CharactersAnimation />
          <CircleAnimation />
        </>
      )}
      <style>{`
        @media (prefers-reduced-motion: reduce) {
          .page-not-found-root {
            background-color: #FFFFFF !important;
            transition: none !important;
          }
          .page-not-found-message {
            opacity: 1 !important;
            transition: none !important;
            transform: none !important;
          }
          .page-not-found-action {
            transition: none !important;
            transform: none !important;
          }
        }
      `}</style>
    </div>
  );
}

// 1. Message Display Component
function MessageDisplay({ isVisible }: { isVisible: boolean }) {
  return (
    <div className="absolute inset-0 z-[100] flex items-center justify-center px-4">
      <div
        className={`page-not-found-message flex w-full max-w-lg flex-col items-center gap-4 rounded-2xl bg-white/95 px-6 py-8 text-center shadow-lg transition-opacity duration-500 md:gap-6 md:px-10 md:py-10 ${
          isVisible ? 'opacity-100 delay-100' : 'opacity-0 delay-0'
        }`}
      >
        <h1 className="order-2 text-2xl font-bold text-navy md:text-4xl">
          Page not found
        </h1>
        <p className="order-1 text-7xl font-extrabold leading-none tracking-tight text-navy md:text-9xl">
          404
        </p>
        <p className="order-3 max-w-md text-base leading-relaxed text-slate-700 md:text-lg">
          The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <button
            type="button"
            onClick={() => window.history.length > 1 ? window.history.back() : window.location.assign("/")}
            className="page-not-found-action min-h-[45px] rounded-lg text-navy border-2 border-navy hover:bg-navy hover:text-white transition-[color,background-color,transform] duration-300 ease-in-out px-6 py-2 text-base font-medium flex items-center gap-2 hover:scale-105"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-transform group-hover:translate-x-1"
            >
              <path d="m12 19-7-7 7-7"/>
              <path d="M19 12H5"/>
            </svg>
            Go Back
          </button>
          <a
            href="/"
            className="flow page-not-found-action min-h-[45px] rounded-lg bg-accent text-navy hover:bg-[#FF8A3D] transition-[color,background-color,transform] duration-300 ease-in-out px-6 py-2 text-base font-medium flex items-center gap-2 hover:scale-105"
          >
            <Flow>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                <polyline points="9 22 9 12 15 12 15 22"/>
              </svg>
              Go Home
            </Flow>
          </a>
        </div>
        <div className="flex flex-wrap justify-center gap-6">
          <a className="flex min-h-[45px] items-center text-brand underline underline-offset-2" href="/products/">
            Browse products
          </a>
          <a className="flex min-h-[45px] items-center text-brand underline underline-offset-2" href="/contact/">
            Contact us
          </a>
        </div>
      </div>
    </div>
  );
}

// 2. Characters Animation Component
type StickFigure = {
  top?: string;
  bottom?: string;
  src: string;
  transform?: string;
  speedX: number;
  speedRotation?: number;
};

function CharactersAnimation() {
  const charactersRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Define stick figures with their properties
    const stickFigures: StickFigure[] = [
      {
        top: '0%',
        src: '/404/figure-1.svg',
        transform: 'rotateZ(-90deg)',
        speedX: 1500,
      },
      {
        top: '10%',
        src: '/404/figure-2.svg',
        speedX: 3000,
        speedRotation: 2000,
      },
      {
        top: '20%',
        src: '/404/figure-3.svg',
        speedX: 5000,
        speedRotation: 1000,
      },
      {
        top: '25%',
        src: '/404/figure-1.svg',
        speedX: 2500,
        speedRotation: 1500,
      },
      {
        top: '35%',
        src: '/404/figure-1.svg',
        speedX: 2000,
        speedRotation: 300,
      },
      {
        bottom: '5%',
        src: '/404/figure-4.svg',
        speedX: 0, // No horizontal movement
      },
    ];

    // Clear existing content
    if (charactersRef.current) {
      charactersRef.current.innerHTML = '';
    }

    // Create and animate each stick figure
    stickFigures.forEach((figure, index) => {
      const stick = document.createElement('img');
      stick.classList.add('characters');
      stick.style.position = 'absolute';
      stick.style.width = '18%';
      stick.style.height = '18%';
      stick.style.objectFit = 'contain';
      stick.alt = '';
      stick.setAttribute('aria-hidden', 'true');

      // Set position
      if (figure.top) stick.style.top = figure.top;
      if (figure.bottom) stick.style.bottom = figure.bottom;
      
      // Set image source
      stick.src = figure.src;
      
      // Set initial transform if specified
      if (figure.transform) stick.style.transform = figure.transform;

      // Append to the container
      charactersRef.current?.appendChild(stick);

      // Skip animation for the last figure (index 5)
      if (index === 5) return;

      // Horizontal movement animation
      stick.animate(
        [{ left: '100%' }, { left: '-20%' }],
        { duration: figure.speedX, easing: 'linear', fill: 'forwards' }
      );

      // Skip rotation for the first figure (index 0)
      if (index === 0) return;

      // Rotation animation
      if (figure.speedRotation) {
        stick.animate(
          [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-360deg)' }],
          { duration: figure.speedRotation, iterations: Infinity, easing: 'linear' }
        );
      }
    });

    // Cleanup function
    return () => {
      if (charactersRef.current) {
        charactersRef.current.innerHTML = '';
      }
    };
  }, []);

  return (
    <div
      ref={charactersRef}
      className="absolute w-[99%] h-[95%]"
      aria-hidden="true"
    />
  );
}

// 3. Circle Animation Component
interface Circulo {
  x: number;
  y: number;
  size: number;
}

function CircleAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestIdRef = useRef<number | null>(null);
  const timerRef = useRef(0);
  const circulosRef = useRef<Circulo[]>([]);

  // Initialize circles array
  const initArr = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    circulosRef.current = [];
    
    const circleCount = window.innerWidth >= 640 ? 300 : 150;
    for (let index = 0; index < circleCount; index++) {
      const randomX = Math.floor(
        Math.random() * ((canvas.width * 3) - (canvas.width * 1.2) + 1)
      ) + (canvas.width * 1.2);
      
      const randomY = Math.floor(
        Math.random() * ((canvas.height) - (canvas.height * (-0.2) + 1))
      ) + (canvas.height * (-0.2));
      
      const size = canvas.width / 1000;
      
      circulosRef.current.push({ x: randomX, y: randomY, size });
    }
  };

  // Drawing function
  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const context = canvas.getContext('2d');
    if (!context) return;
    
    timerRef.current++;
    context.setTransform(1, 0, 0, 1, 0, 0);
    
    const distanceX = canvas.width / 80;
    const growthRate = canvas.width / 1000;
    
    context.fillStyle = 'white';
    context.clearRect(0, 0, canvas.width, canvas.height);
    
    circulosRef.current.forEach((circulo) => {
      context.beginPath();
      
      if (timerRef.current < 65) {
        circulo.x = circulo.x - distanceX;
        circulo.size = circulo.size + growthRate;
      }
      
      if (timerRef.current > 65 && timerRef.current < 500) {
        circulo.x = circulo.x - (distanceX * 0.02);
        circulo.size = circulo.size + (growthRate * 0.2);
      }
      
      context.arc(circulo.x, circulo.y, circulo.size, 0, 360);
      context.fill();
    });
    
    if (timerRef.current > 500) {
      requestIdRef.current = null;
      return;
    }
    
    requestIdRef.current = requestAnimationFrame(draw);
  };

  // Initialize canvas and start animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Set canvas dimensions
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    let lastWidth = window.innerWidth;
    
    // Initialize and start animation
    timerRef.current = 0;
    initArr();
    draw();
    
    // Handle window resize
    let resizeTimer = 0;
    const handleResize = () => {
      if (window.innerWidth === lastWidth) return;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const width = window.innerWidth;
        if (width === lastWidth) return;
        lastWidth = width;
        canvas.width = width;
        canvas.height = window.innerHeight;
        timerRef.current = 0;
        if (requestIdRef.current !== null) {
          cancelAnimationFrame(requestIdRef.current);
          requestIdRef.current = null;
        }
        const context = canvas.getContext('2d');
        context?.reset();
        initArr();
        draw();
      }, 250);
    };
    
    window.addEventListener('resize', handleResize);
    
    // Clean up
    return () => {
      window.removeEventListener('resize', handleResize);
      window.clearTimeout(resizeTimer);
      if (requestIdRef.current !== null) {
        cancelAnimationFrame(requestIdRef.current);
      }
    };
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full" aria-hidden="true" />;
}
