import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  CalendarDays,
  Camera,
  MapPin,
  Mic2,
  Radio,
  Ticket,
  Users,
  Video,
  Music2,
  Presentation,
} from "lucide-react";

import "./ExploreStage.css";

const clamp = (v, min = 0, max = 1) =>
  Math.min(Math.max(v, min), max);

const lerp = (a, b, t) => a + (b - a) * t;

const distance3D = (a, b) =>
  Math.sqrt(
    Math.pow(b.x - a.x, 2) +
      Math.pow(b.y - a.y, 2) +
      Math.pow(b.z - a.z, 2)
  );

/* ================================================================
   WORLD NODES

   Much larger distances than before.

   Each destination feels like a different location in space rather
   than another section stacked behind the previous one.
   ================================================================ */

const WORLD_NODES = [
  {
    id: "node-01",
    x: 0,
    y: 0,
    z: -1800,
    type: "ORIGIN",
  },

  {
    id: "node-02",
    x: 1050,
    y: -520,
    z: -5200,
    type: "FEATURES",
  },

  {
    id: "node-03",
    x: -1250,
    y: 720,
    z: -9300,
    type: "DISCOVER",
  },

  {
    id: "node-04",
    x: 1450,
    y: -680,
    z: -13700,
    type: "EVENTS",
  },

  {
    id: "node-05",
    x: -1150,
    y: 850,
    z: -18300,
    type: "COMMUNITY",
  },

  {
    id: "node-06",
    x: 700,
    y: -500,
    z: -23200,
    type: "DESTINATION",
  },
];

/* ================================================================
   DETERMINISTIC RANDOM
   ================================================================ */

function createRandom(seedValue = 918273) {
  let seed = seedValue;

  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

/* ================================================================
   STARFIELD
   ================================================================ */

function createStars(count = 760) {
  const random = createRandom(918273);

  const stars = [];

  for (let i = 0; i < count; i += 1) {
    stars.push({
      id: i,

      x: (random() - 0.5) * 5200,

      y: (random() - 0.5) * 3400,

      z: -random() * 26000,

      size: 0.8 + random() * 2.8,

      opacity: 0.12 + random() * 0.65,

      depth: 0.5 + random() * 1.5,
    });
  }

  return stars;
}

/* ================================================================
   VECTOR HELPERS

   Used to build a real 3D spiral around the travel direction.
   ================================================================ */

function normalize(v) {
  const length =
    Math.sqrt(
      v.x * v.x +
        v.y * v.y +
        v.z * v.z
    ) || 1;

  return {
    x: v.x / length,
    y: v.y / length,
    z: v.z / length,
  };
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,

    y: a.z * b.x - a.x * b.z,

    z: a.x * b.y - a.y * b.x,
  };
}

function add(a, b) {
  return {
    x: a.x + b.x,
    y: a.y + b.y,
    z: a.z + b.z,
  };
}

function scaleVector(v, amount) {
  return {
    x: v.x * amount,
    y: v.y * amount,
    z: v.z * amount,
  };
}

/* ================================================================
   BUILD SPIRAL

   Unlike the previous route, this creates a real 3D spiral around
   the line between two destinations.

   This is what creates the "golden glowing road through space"
   effect from the reference image.
   ================================================================ */

function buildSpiralPoints(from, to, steps = 90) {
  const direction = normalize({
    x: to.x - from.x,
    y: to.y - from.y,
    z: to.z - from.z,
  });

  let reference = {
    x: 0,
    y: 1,
    z: 0,
  };

  if (Math.abs(direction.y) > 0.85) {
    reference = {
      x: 1,
      y: 0,
      z: 0,
    };
  }

  const side = normalize(
    cross(direction, reference)
  );

  const vertical = normalize(
    cross(side, direction)
  );

  const totalDistance = distance3D(
    from,
    to
  );

  const points = [];

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;

    const center = {
      x: lerp(from.x, to.x, t),
      y: lerp(from.y, to.y, t),
      z: lerp(from.z, to.z, t),
    };

    /*
     * Bigger in the middle, smaller at destinations.
     * This makes the spiral tighten around the nodes.
     */
    const radius =
      Math.sin(Math.PI * t) *
      Math.min(
        250,
        Math.max(150, totalDistance * 0.055)
      );

    /*
     * Multiple turns.
     */
    const turns = 3.8;

    const angle =
      t * Math.PI * 2 * turns;

    const spiralOffset = add(
      scaleVector(
        side,
        Math.cos(angle) * radius
      ),
      scaleVector(
        vertical,
        Math.sin(angle) * radius
      )
    );

    const point = add(
      center,
      spiralOffset
    );

    points.push({
      ...point,
      t,
    });
  }

  return points;
}

/* ================================================================
   SPIRAL ROUTE

   Features:

   1. Full glowing path
   2. Progressive active illumination
   3. Main scroll-controlled energy particle
   4. Trailing particles
   5. Event-management objects floating around route
   ================================================================ */

function SpiralRoute({
  from,
  to,
  active,
  progress,
  routeIndex,
}) {
  const steps = 90;

  const points = useMemo(
    () =>
      buildSpiralPoints(
        from,
        to,
        steps
      ),
    [from, to]
  );

  const segments = useMemo(() => {
    const result = [];

    for (
      let i = 0;
      i < points.length - 1;
      i += 1
    ) {
      const a = points[i];
      const b = points[i + 1];

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;

      const length = Math.sqrt(
        dx * dx +
          dy * dy +
          dz * dz
      );

      const midX =
        (a.x + b.x) / 2;

      const midY =
        (a.y + b.y) / 2;

      const midZ =
        (a.z + b.z) / 2;

      const rotateY =
        Math.atan2(-dz, dx) *
        (180 / Math.PI);

      const horizontal =
        Math.sqrt(
          dx * dx +
            dz * dz
        );

      const rotateZ =
        Math.atan2(
          dy,
          horizontal
        ) *
        (180 / Math.PI);

      result.push({
        midX,
        midY,
        midZ,
        length,
        rotateY,
        rotateZ,
        t: a.t,
      });
    }

    return result;
  }, [points]);

  /* --------------------------------------------------------------
     Scroll position of the courier.

     0 = previous node
     1 = next node
     -------------------------------------------------------------- */

  const courierProgress = clamp(
    progress,
    0,
    1
  );

  const courierPointIndex = Math.min(
    points.length - 1,
    Math.floor(
      courierProgress *
        (points.length - 1)
    )
  );

  const nextPointIndex = Math.min(
    points.length - 1,
    courierPointIndex + 1
  );

  const localPointProgress =
    courierProgress *
      (points.length - 1) -
    courierPointIndex;

  const currentPoint =
    points[courierPointIndex];

  const nextPoint =
    points[nextPointIndex];

  const courier = {
    x: lerp(
      currentPoint.x,
      nextPoint.x,
      localPointProgress
    ),

    y: lerp(
      currentPoint.y,
      nextPoint.y,
      localPointProgress
    ),

    z: lerp(
      currentPoint.z,
      nextPoint.z,
      localPointProgress
    ),
  };

  /* --------------------------------------------------------------
     Trailing energy particles.
     -------------------------------------------------------------- */

  const trailParticles = useMemo(
    () =>
      Array.from(
        { length: 12 },
        (_, index) => ({
          id: index,

          offset:
            0.018 +
            index * 0.024,

          size:
            2.5 +
            (index % 4),

          opacity:
            0.9 -
            index * 0.055,
        })
      ),
    []
  );

  /* --------------------------------------------------------------
     Event-management objects.

     These are distributed through the route so the empty space
     feels purposeful.
     -------------------------------------------------------------- */

  const spaceObjects = useMemo(() => {
    const icons = [
      CalendarDays,
      Ticket,
      Mic2,
      Users,
      MapPin,
      Camera,
      Radio,
      Video,
      Music2,
      Presentation,
    ];

    return Array.from(
      { length: 10 },
      (_, index) => {
        const t =
          0.08 +
          index * 0.085;

        const pointIndex = Math.floor(
          t * (points.length - 1)
        );

        const point =
          points[
            Math.min(
              pointIndex,
              points.length - 1
            )
          ];

        const Icon =
          icons[
            index % icons.length
          ];

        return {
          id: index,

          t,

          Icon,

          x:
            point.x +
            Math.sin(index * 2.4) *
              180,

          y:
            point.y +
            Math.cos(index * 1.7) *
              160,

          z:
            point.z +
            Math.sin(index * 1.4) *
              120,

          size:
            22 +
            (index % 3) * 8,
        };
      }
    );
  }, [points]);

  return (
    <div
      className={`explore-spiral ${
        active ? "is-active" : ""
      }`}
      data-route={routeIndex}
    >
      {/* =========================================================
          PATH
          ========================================================= */}

      {segments.map((segment, index) => {
        /*
         * How much of the path has been travelled.
         *
         * The currently travelled portion gets bright.
         * The future portion remains visible but dim.
         */

        const segmentProgress =
          index / segments.length;

        const travelled =
          segmentProgress <=
          courierProgress;

        const nearCourier =
          Math.abs(
            segmentProgress -
              courierProgress
          ) < 0.045;

        return (
          <div
            key={`route-segment-${routeIndex}-${index}`}
            className={`explore-spiral-seg ${
              travelled
                ? "is-travelled"
                : ""
            } ${
              nearCourier
                ? "is-near-courier"
                : ""
            }`}
            style={{
              width: `${segment.length}px`,

              transform: `
                translate3d(
                  ${segment.midX}px,
                  ${segment.midY}px,
                  ${segment.midZ}px
                )
                rotateY(${segment.rotateY}deg)
                rotateZ(${segment.rotateZ}deg)
                translateX(${
                  -segment.length / 2
                }px)
              `,

              opacity: active
                ? travelled
                  ? 0.95
                  : 0.18
                : 0.1,
            }}
          />
        );
      })}

      {/* =========================================================
          SECONDARY TRAIL
          ========================================================= */}

      {trailParticles.map(
        (particle) => {
          const particleProgress =
            clamp(
              courierProgress -
                particle.offset,
              0,
              1
            );

          const index = Math.min(
            points.length - 1,
            Math.floor(
              particleProgress *
                (points.length - 1)
            )
          );

          const next = Math.min(
            points.length - 1,
            index + 1
          );

          const frac =
            particleProgress *
              (points.length - 1) -
            index;

          const a = points[index];

          const b = points[next];

          const x = lerp(
            a.x,
            b.x,
            frac
          );

          const y = lerp(
            a.y,
            b.y,
            frac
          );

          const z = lerp(
            a.z,
            b.z,
            frac
          );

          return (
            <div
              key={`trail-${routeIndex}-${particle.id}`}
              className="explore-energy-particle trail"
              style={{
                transform: `
                  translate3d(
                    ${x}px,
                    ${y}px,
                    ${z}px
                  )
                `,

                opacity:
                  active
                    ? particle.opacity
                    : 0.05,
              }}
            >
              <span
                style={{
                  width: `${particle.size}px`,
                  height: `${particle.size}px`,
                }}
              />
            </div>
          );
        }
      )}

      {/* =========================================================
          MAIN COURIER
          ========================================================= */}

      <div
        className="explore-courier"
        style={{
          transform: `
            translate3d(
              ${courier.x}px,
              ${courier.y}px,
              ${courier.z}px
            )
          `,

          opacity: active ? 1 : 0.25,
        }}
      >
        <span className="courier-core" />
        <span className="courier-ring ring-a" />
        <span className="courier-ring ring-b" />
        <span className="courier-ring ring-c" />

        <span className="courier-tail" />
      </div>

      {/* =========================================================
          EVENT / SPACE OBJECTS
          ========================================================= */}

      {spaceObjects.map(
        ({
          id,
          Icon,
          x,
          y,
          z,
          size,
          t,
        }) => {
          const reached =
            t <= courierProgress;

          return (
            <div
              key={`space-object-${routeIndex}-${id}`}
              className={`explore-space-object ${
                reached
                  ? "is-passed"
                  : ""
              }`}
              style={{
                transform: `
                  translate3d(
                    ${x}px,
                    ${y}px,
                    ${z}px
                  )
                `,

                opacity: active
                  ? reached
                    ? 0.24
                    : 0.55
                  : 0.08,
              }}
            >
              <div
                className="space-object-icon"
                style={{
                  width: `${size}px`,
                  height: `${size}px`,
                }}
              >
                <Icon
                  size={size * 0.48}
                  strokeWidth={1.3}
                />
              </div>

              <span className="space-object-orbit" />
            </div>
          );
        }
      )}

      {/* =========================================================
          DESTINATION ENERGY BEACON
          ========================================================= */}

      <div
        className="explore-destination-beacon"
        style={{
          transform: `
            translate3d(
              ${to.x}px,
              ${to.y}px,
              ${to.z}px
            )
          `,
          opacity: active
            ? courierProgress > 0.72
              ? 1
              : 0.35
            : 0.1,
        }}
      >
        <span />
      </div>
    </div>
  );
}

/* ================================================================
   PLANET / DESTINATION
   ================================================================ */

function ExplorePlanet({
  node,
  index,
  active,
}) {
  return (
    <div
      className={`explore-planet ${
        active ? "is-active" : ""
      }`}
      style={{
        transform: `
          translate3d(
            ${node.x}px,
            ${node.y}px,
            ${node.z}px
          )
        `,
      }}
    >
      <div className="planet-orbit orbit-one" />

      <div className="planet-orbit orbit-two" />

      <div className="planet-orbit orbit-three" />

      <div className="planet-orbit orbit-four" />

      <div className="planet-core">
        <span />
        <span />
      </div>

      <div className="planet-pulse" />

      <div className="planet-label">
        DESTINATION&nbsp;
        {String(index + 1).padStart(
          2,
          "0"
        )}
      </div>
    </div>
  );
}

/* ================================================================
   MAIN EXPLORE STAGE
   ================================================================ */

export function ExploreStage({
  children,
}) {
  const sectionRef = useRef(null);

  const worldRef = useRef(null);

  const progressRef = useRef(0);

  const cameraRef = useRef({
    x: 0,
    y: 0,
    z: 0,
  });

  const previousFocusRef = useRef(0);

  const [activeIndex, setActiveIndex] =
    useState(0);

  const [isTravelling, setIsTravelling] =
    useState(false);

  const [pathProgress, setPathProgress] =
    useState(0);

  const planes = useMemo(
    () =>
      React.Children.toArray(
        children
      ),
    [children]
  );

  const count = Math.max(
    planes.length,
    1
  );

  const stars = useMemo(
    () => createStars(760),
    []
  );

  /* ==============================================================
     NODE CREATION
     ============================================================== */

  const nodes = useMemo(() => {
    return planes.map(
      (_, index) => {
        return (
          WORLD_NODES[index] || {
            x:
              (index % 2 === 0
                ? 1
                : -1) *
              (900 +
                index * 140),

            y:
              ((index % 3) - 1) *
              600,

            z:
              -1800 -
              index * 4800,

            type: `NODE-${index + 1}`,
          }
        );
      }
    );
  }, [planes]);

  /* ==============================================================
     CAMERA TARGET

     Camera travels directly between destinations.
     ============================================================== */

  const getCameraTarget = (
    focus
  ) => {
    const safeFocus = clamp(
      focus,
      0,
      Math.max(count - 1, 0)
    );

    const i0 = Math.floor(
      safeFocus
    );

    const i1 = Math.min(
      count - 1,
      i0 + 1
    );

    const local =
      safeFocus - i0;

    const a = nodes[i0];

    const b = nodes[i1];

    if (!a || !b) {
      return {
        x: 0,
        y: 0,
        z: 0,
      };
    }

    return {
      x: lerp(
        a.x,
        b.x,
        local
      ),

      y:
        lerp(
          a.y,
          b.y,
          local
        ) +
        Math.sin(
          local * Math.PI
        ) *
          100,

      z: lerp(
        a.z,
        b.z,
        local
      ),
    };
  };

  /* ==============================================================
     SCROLL MEASUREMENT
     ============================================================== */

  useEffect(() => {
    const section =
      sectionRef.current;

    if (!section)
      return undefined;

    const measure = () => {
      const rect =
        section.getBoundingClientRect();

      const scrollDistance =
        section.offsetHeight -
        window.innerHeight;

      const raw =
        scrollDistance > 0
          ? -rect.top /
            scrollDistance
          : 0;

      progressRef.current =
        clamp(raw);
    };

    measure();

    window.addEventListener(
      "scroll",
      measure,
      { passive: true }
    );

    window.addEventListener(
      "resize",
      measure,
      { passive: true }
    );

    return () => {
      window.removeEventListener(
        "scroll",
        measure
      );

      window.removeEventListener(
        "resize",
        measure
      );
    };
  }, []);

  /* ==============================================================
     ANIMATION LOOP
     ============================================================== */

  useEffect(() => {
    let raf = 0;

    let alive = true;

    const tick = () => {
      if (!alive) return;

      raf =
        requestAnimationFrame(
          tick
        );

      const progress =
        progressRef.current;

      const focus =
        progress *
        Math.max(
          count - 1,
          0
        );

      /*
       * Store fractional travel position.
       */
      setPathProgress(focus);

      const target =
        getCameraTarget(focus);

      const camera =
        cameraRef.current;

      /*
       * Slower interpolation gives the journey
       * cinematic weight.
       */
      camera.x = lerp(
        camera.x,
        target.x,
        0.055
      );

      camera.y = lerp(
        camera.y,
        target.y,
        0.055
      );

      camera.z = lerp(
        camera.z,
        target.z,
        0.055
      );

      if (worldRef.current) {
        worldRef.current.style.transform = `
          translate3d(
            ${-camera.x}px,
            ${-camera.y}px,
            ${-camera.z}px
          )
        `;
      }

      /*
       * Detect whether the user has arrived.
       *
       * Small settle zone prevents sections from flickering
       * during the final part of the journey.
       */
      const nearestIndex = clamp(
        Math.round(focus),
        0,
        count - 1
      );

      const distanceFromNode =
        Math.abs(
          focus -
            nearestIndex
        );

      const reached =
        distanceFromNode <
        0.13;

      /*
       * Determine whether the user is actually moving
       * between nodes.
       */
      const previous =
        previousFocusRef.current;

      const movement =
        Math.abs(
          focus - previous
        );

      previousFocusRef.current =
        focus;

      const travelling =
        !reached ||
        movement > 0.001;

      setIsTravelling(
        (prev) =>
          prev !== travelling
            ? travelling
            : prev
      );

      if (reached) {
        setActiveIndex(
          (prev) =>
            prev === nearestIndex
              ? prev
              : nearestIndex
        );
      }
    };

    raf =
      requestAnimationFrame(
        tick
      );

    return () => {
      alive = false;

      cancelAnimationFrame(
        raf
      );
    };
  }, [
    count,
    nodes,
  ]);

  /* ==============================================================
     FIT CONTENT

     Keeps each reached section fully inside the viewport.
     ============================================================== */

  useEffect(() => {
    const fitPlanes = () => {
      const planeNodes =
        sectionRef.current?.querySelectorAll(
          "[data-explore-plane]"
        );

      if (!planeNodes)
        return;

      const maxW =
        window.innerWidth *
        0.92;

      const maxH =
        window.innerHeight *
        0.82;

      planeNodes.forEach(
        (plane) => {
          const group =
            plane.querySelector(
              ".explore-group"
            );

          const inner =
            plane.querySelector(
              ".explore-plane-inner"
            );

          if (!inner) return;

          if (group) {
            group.style.transform =
              "scale(1)";
          }

          const target =
            group || inner;

          const width =
            target.scrollWidth ||
            target.offsetWidth;

          const height =
            target.scrollHeight ||
            target.offsetHeight;

          if (
            !width ||
            !height
          )
            return;

          const scale =
            Math.min(
              1,
              maxW / width,
              maxH / height
            );

          const finalScale =
            Math.max(
              Math.min(
                scale,
                1
              ),
              0.52
            );

          if (group) {
            group.style.transformOrigin =
              "top center";

            group.style.transform = `
              scale(
                ${finalScale.toFixed(
                  3
                )}
              )
            `;
          }
        }
      );
    };

    const observer =
      new ResizeObserver(
        fitPlanes
      );

    const section =
      sectionRef.current;

    if (section) {
      observer.observe(
        section
      );
    }

    window.addEventListener(
      "resize",
      fitPlanes
    );

    fitPlanes();

    const timers = [
      200,
      600,
      1200,
      2000,
      3500,
    ].map((ms) =>
      setTimeout(
        fitPlanes,
        ms
      )
    );

    return () => {
      observer.disconnect();

      window.removeEventListener(
        "resize",
        fitPlanes
      );

      timers.forEach(
        clearTimeout
      );
    };
  }, [
    planes,
    activeIndex,
  ]);

  /* ==============================================================
     MUCH LONGER SCROLL JOURNEY
     ============================================================== */

  const stageHeight =
    Math.max(
      count * 220,
      220
    );

  return (
    <section
      ref={sectionRef}
      className="explore-stage"
      style={{
        height: `${stageHeight}vh`,
      }}
      aria-label="EventSphere spatial journey"
    >
      <div className="explore-sticky">
        {/* ========================================================
            GALAXY
            ======================================================== */}

        <div className="explore-galaxy">
          <div className="galaxy-nebula nebula-a" />

          <div className="galaxy-nebula nebula-b" />

          <div className="galaxy-nebula nebula-c" />

          <div className="galaxy-nebula nebula-d" />

          <div className="galaxy-stars">
            {stars.map(
              (star) => (
                <span
                  key={star.id}
                  className="galaxy-star"
                  style={{
                    transform: `
                      translate3d(
                        ${star.x}px,
                        ${star.y}px,
                        ${star.z}px
                      )
                    `,

                    width: `${star.size}px`,

                    height: `${star.size}px`,

                    opacity:
                      star.opacity,
                  }}
                />
              )
            )}
          </div>

          {/* large distant star clouds */}
          <div className="galaxy-dust dust-a" />
          <div className="galaxy-dust dust-b" />
        </div>

        {/* ========================================================
            3D WORLD
            ======================================================== */}

        <div className="explore-scene">
          <div
            ref={worldRef}
            className="explore-world"
          >
            {/* ====================================================
                SPIRAL ROUTES
                ==================================================== */}

            {nodes.map(
              (
                node,
                index
              ) => {
                if (
                  index >=
                  nodes.length - 1
                ) {
                  return null;
                }

                const routeLocal =
                  clamp(
                    pathProgress -
                      index,
                    0,
                    1
                  );

                return (
                  <SpiralRoute
                    key={`spiral-${index}`}
                    from={node}
                    to={
                      nodes[
                        index + 1
                      ]
                    }
                    routeIndex={index}
                    active={
                      index ===
                        Math.floor(
                          pathProgress
                        ) ||
                      index ===
                        activeIndex
                    }
                    progress={
                      routeLocal
                    }
                  />
                );
              }
            )}

            {/* ====================================================
                DESTINATION NODES
                ==================================================== */}

            {nodes.map(
              (
                node,
                index
              ) => (
                <ExplorePlanet
                  key={`planet-${index}`}
                  node={node}
                  index={index}
                  active={
                    index ===
                    activeIndex
                  }
                />
              )
            )}

            {/* ====================================================
                CONTENT PLANES

                IMPORTANT:
                Only active reached plane is visible.
                ==================================================== */}

            {planes.map(
              (
                child,
                index
              ) => {
                const node =
                  nodes[index];

                const isActive =
                  index ===
                    activeIndex &&
                  !isTravelling;

                return (
                  <div
                    key={
                      child.key ||
                      `plane-${index}`
                    }
                    data-explore-plane={
                      index
                    }
                    className={`explore-plane ${
                      isActive
                        ? "is-visible"
                        : ""
                    }`}
                    style={{
                      transform: `
                        translate3d(
                          ${node.x}px,
                          ${node.y}px,
                          ${node.z}px
                        )
                        translate(-50%, -50%)
                        scale(
                          var(
                            --content-scale,
                            1
                          )
                        )
                      `,
                    }}
                  >
                    <div className="explore-plane-inner">
                      {child}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </div>

        {/* ========================================================
            TRAVEL HUD
            ======================================================== */}

        <div className="explore-travel-hud">
          <div className="travel-status">
            <span className="travel-status-dot" />

            <span>
              {isTravelling
                ? "TRAVERSING EVENT SPACE"
                : `DESTINATION ${String(
                    activeIndex + 1
                  ).padStart(
                    2,
                    "0"
                  )}`}
            </span>
          </div>

          <div className="travel-line">
            {planes.map(
              (_, index) => (
                <span
                  key={index}
                  className={
                    index ===
                    activeIndex
                      ? "is-active"
                      : ""
                  }
                />
              )
            )}
          </div>

          <div className="travel-counter">
            {String(
              activeIndex + 1
            ).padStart(2, "0")}

            <small>/</small>

            {String(
              count
            ).padStart(2, "0")}
          </div>
        </div>

        {/* ========================================================
            NODE RAIL
            ======================================================== */}

        <div className="explore-node-rail">
          {planes.map(
            (_, index) => (
              <span
                key={index}
                className={
                  index ===
                  activeIndex
                    ? "is-active"
                    : ""
                }
              />
            )
          )}
        </div>

        {/* ========================================================
            TRAVEL MESSAGE
            ======================================================== */}

        {isTravelling && (
          <div className="explore-travel-message">
            <div className="travel-message-line" />

            <span>
              FOLLOW THE EVENT
              CONSTELLATION
            </span>

            <div className="travel-message-sub">
              NAVIGATING TO DESTINATION{" "}
              {String(
                Math.min(
                  Math.floor(
                    pathProgress
                  ) + 2,
                  count
                )
              ).padStart(
                2,
                "0"
              )}
            </div>
          </div>
        )}

        {/* ========================================================
            TOP TRAVEL INDICATOR
            ======================================================== */}

        <div className="explore-flight-indicator">
          <span className="flight-dot" />

          <span className="flight-line" />

          <span>
            SPATIAL EVENT NETWORK
          </span>
        </div>
      </div>
    </section>
  );
}

/* ================================================================
   GROUP
   ================================================================ */

export function ExploreGroup({
  children,
  className = "",
}) {
  return (
    <div
      className={`explore-group ${className}`.trim()}
    >
      {children}
    </div>
  );
}

export default ExploreStage;