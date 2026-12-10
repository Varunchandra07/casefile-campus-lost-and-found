"use client";

import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import type { PointerEvent } from "react";
import { ArrowUpRight, Fingerprint, MapPin, Sparkles } from "lucide-react";

export function HeroScene() {
  const reduceMotion = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const tiltX = useSpring(useTransform(pointerX, [-0.5, 0.5], [-11, 11]), {
    stiffness: 95,
    damping: 20,
    mass: 0.8,
  });
  const tiltY = useSpring(useTransform(pointerY, [-0.5, 0.5], [8, -8]), {
    stiffness: 95,
    damping: 20,
    mass: 0.8,
  });

  function trackPointer(event: PointerEvent<HTMLDivElement>) {
    if (reduceMotion || event.pointerType !== "mouse") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerX.set((event.clientX - bounds.left) / bounds.width - 0.5);
    pointerY.set((event.clientY - bounds.top) / bounds.height - 0.5);
  }

  function resetPointer() {
    pointerX.set(0);
    pointerY.set(0);
  }

  return (
    <div
      className="hero-scene"
      aria-label="Illustrated 3D case file with a possible match"
      onPointerMove={trackPointer}
      onPointerLeave={resetPointer}
    >
      <div className="scene-glow" />
      <div className="scene-ambience" aria-hidden="true">
        <span className="orbit-sweep orbit-one" />
        <span className="orbit-sweep orbit-two" />
        <i className="scene-star star-one" />
        <i className="scene-star star-two" />
        <i className="scene-star star-three" />
      </div>
      <motion.div
        className="scene-grid"
        initial={reduceMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, ease: "easeOut" }}
      />
      <motion.div
        className="floating-note note-left"
        animate={reduceMotion ? {} : { y: [0, -7, 0], rotate: [-4, -2, -4] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      >
        <span className="note-icon">
          <MapPin size={15} />
        </span>
        <span>
          <small>Last seen near</small>
          <strong>North Library</strong>
        </span>
      </motion.div>
      <motion.div
        className="folder-stage"
        style={reduceMotion ? {} : { rotateX: tiltY, rotateY: tiltX }}
      >
        <motion.div
          className="folder-3d"
          initial={
            reduceMotion
              ? false
              : { opacity: 0, rotateY: -24, rotateX: 8, y: 26 }
          }
          animate={{ opacity: 1, rotateY: -12, rotateX: 5, y: 0 }}
          whileHover={
            reduceMotion ? {} : { rotateY: -4, rotateX: 1, y: -7, scale: 1.015 }
          }
          transition={{
            duration: 0.8,
            type: "spring",
            stiffness: 90,
            damping: 18,
          }}
        >
          <div className="folder-tab">ACTIVE INVESTIGATION</div>
          <div
            className="folder-page-stack page-stack-back"
            aria-hidden="true"
          />
          <div
            className="folder-page-stack page-stack-front"
            aria-hidden="true"
          />
          <div className="folder-paper">
            <div className="paper-heading">
              <span className="paper-kicker">
                CASE FILE <b>NO. 0042</b>
              </span>
              <span className="paper-seal">CF</span>
            </div>
            <div className="headphone-art" aria-hidden="true">
              <div className="headphone-depth" />
              <div className="headband" />
              <div className="earcup earcup-left" />
              <div className="earcup earcup-right" />
              <div className="earcup-inner earcup-inner-left" />
              <div className="earcup-inner earcup-inner-right" />
              <span className="headphone-highlight headphone-highlight-left" />
              <span className="headphone-highlight headphone-highlight-right" />
              <span className="art-sheen" />
            </div>
            <div className="paper-title">
              A pair of
              <br />
              <em>headphones</em>
            </div>
            <div className="paper-footer">
              <span>REPORTED TODAY</span>
              <span>FILED / 09:42 AM</span>
            </div>
          </div>
          <div className="paper-clip" aria-hidden="true">
            <span />
          </div>
          <div className="folder-side" />
        </motion.div>
      </motion.div>
      <motion.div
        className="floating-note note-right"
        animate={reduceMotion ? {} : { y: [0, 7, 0], rotate: [3, 1, 3] }}
        transition={{
          duration: 7,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 0.5,
        }}
      >
        <div className="match-ring">
          <Fingerprint size={18} />
        </div>
        <span>
          <small>Match confidence</small>
          <strong>
            94% <i>Strong lead</i>
          </strong>
        </span>
        <span className="match-arrow">
          <ArrowUpRight size={15} />
        </span>
      </motion.div>
      <div className="scene-caption">
        <Sparkles size={13} /> YOUR DETECTIVE&apos;S DESK <span>/</span> LIVE
        INVESTIGATION
      </div>
    </div>
  );
}
