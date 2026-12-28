import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

import { useEventContext } from '../../context/EventContext';

import './SpatialEvents.css';


/* ============================================================================
   HELPERS
   ============================================================================ */

const clamp = (
  value,
  min = 0,
  max = 1
) => {
  return Math.min(
    Math.max(value, min),
    max
  );
};


const lerp = (
  start,
  end,
  amount
) => {
  return start + (end - start) * amount;
};


/* ============================================================================
   SPATIAL EVENTS
   ============================================================================ */

export function SpatialEvents() {

  const {
    events,
    setActiveModalEvent,
  } = useEventContext();


  /* --------------------------------------------------------------------------
     REFS
     -------------------------------------------------------------------------- */

  const sectionRef =
    useRef(null);

  const swayRef =
    useRef(null);

  const dollyRef =
    useRef(null);

  const progressRef =
    useRef(0);


  /*
   * Smoothed camera values.
   *
   * The camera is intentionally isolated from the page itself.
   * The sticky viewport never moves.
   */
  const smoothStateRef =
    useRef({
      camX: 0,
      camY: 0,
      camZ: 0,
      scale: 1,
      rotationX: 0,
      rotationY: 0,
    });


  /* --------------------------------------------------------------------------
     STATE
     -------------------------------------------------------------------------- */

  const [
    activeIndex,
    setActiveIndex,
  ] = useState(0);


  /* --------------------------------------------------------------------------
     EVENTS
     -------------------------------------------------------------------------- */

  const cards = useMemo(
    () =>
      events
        .slice(0, 6),

    [events]
  );


  const count =
    Math.max(
      cards.length,
      1
    );


  /* --------------------------------------------------------------------------
     3D WORLD CONFIGURATION
     -------------------------------------------------------------------------- */

  /*
   * Distance between events in the 3D hallway.
   *
   * Pushed out from 560 → 940 so each card reads as its own distinct
   * "stop" the camera travels to, rather than a tight cluster you
   * cross-fade through. Combined with CAMERA_DISTANCE staying close,
   * this is what makes the zoom-in read as arriving somewhere new.
   */
  const DEPTH_STEP = 940;


  /*
   * Side-to-side placement.
   *
   * Widened alongside DEPTH_STEP so the zig-zag reads clearly at the
   * new distance instead of looking like a straight line from afar.
   */
  const SIDE_OFFSET = 210;


  /*
   * Camera distance from active card. Deliberately NOT increased with
   * DEPTH_STEP — the camera always parks this close to whichever card
   * is in focus, so a bigger DEPTH_STEP only pushes the *other* cards
   * further away, it doesn't make the active one feel more distant.
   */
  const CAMERA_DISTANCE = 430;


  /* --------------------------------------------------------------------------
     CARD LAYOUT
     -------------------------------------------------------------------------- */

  const layout = useMemo(
    () => {

      return cards.map(
        (_, index) => {

          const isLeft =
            index % 2 === 0;

          return {
            x:
              isLeft
                ? -SIDE_OFFSET
                : SIDE_OFFSET,

            y: 0,

            z:
              -index *
              DEPTH_STEP,

            /*
             * Pushed from ±7deg → ±24deg. At the old angle the card
             * arrival barely registered as a turn; this is a real
             * "camera swings to face the next card" angle instead.
             */
            rotY:
              isLeft
                ? 24
                : -24,

            scale: 1,
          };
        }
      );

    },
    [cards]
  );


  /* --------------------------------------------------------------------------
     DECORATIVE GOLD LIGHTS
     -------------------------------------------------------------------------- */

  const neonBars = useMemo(
    () => {

      return Array.from(
        {
          length: 10,
        },
        (_, index) => {

          const side =
            index % 2 === 0
              ? -1
              : 1;

          return {
            side,

            z:
              -index *
              (DEPTH_STEP * 0.55),

            xOffset:
              300 +
              (index % 3) *
              55,

            color:
              index % 3 === 0
                ? 'var(--color-gold-light)'
                : 'var(--color-gold)',
          };
        }
      );

    },
    []
  );


  /* ==========================================================================
     SCROLL TRACKING
     ========================================================================== */

  useEffect(() => {

    let ticking = false;


    const updateProgress =
      () => {

        const section =
          sectionRef.current;


        if (!section) {
          ticking = false;
          return;
        }


        /*
         * The section itself is the invisible scroll track.
         *
         * The visible .spatial-sticky-wrapper stays fixed
         * at 100vh while this section moves underneath it.
         */
        const rect =
          section.getBoundingClientRect();


        const scrollDistance =
          Math.max(
            1,
            section.offsetHeight -
              window.innerHeight
          );


        const travelled =
          Math.min(
            Math.max(
              -rect.top,
              0
            ),
            scrollDistance
          );


        const progress =
          scrollDistance > 0
            ? travelled /
              scrollDistance
            : 0;


        const safeProgress =
          clamp(progress);


        progressRef.current =
          safeProgress;


        /*
         * Active event.
         */
        const nextIndex =
          Math.min(
            count - 1,

            Math.round(
              safeProgress *
                Math.max(
                  count - 1,
                  1
                )
            )
          );


        setActiveIndex(
          nextIndex
        );


        ticking = false;
      };


    const onScroll =
      () => {

        if (ticking) {
          return;
        }

        ticking = true;

        requestAnimationFrame(
          updateProgress
        );
      };


    updateProgress();


    window.addEventListener(
      'scroll',
      onScroll,
      {
        passive: true,
      }
    );


    window.addEventListener(
      'resize',
      updateProgress
    );


    return () => {

      window.removeEventListener(
        'scroll',
        onScroll
      );

      window.removeEventListener(
        'resize',
        updateProgress
      );

    };

  }, [count]);


  /* ==========================================================================
     3D CAMERA
     ========================================================================== */

  useEffect(() => {

    let frameId;


    const animate =
      () => {

        const progress =
          progressRef.current;


        /*
         * Convert page progress into
         * 0 → last card index.
         */
        const focusPosition =
          progress *
          Math.max(
            count - 1,
            1
          );


        const currentIndex =
          Math.min(
            Math.floor(
              focusPosition
            ),
            Math.max(
              count - 1,
              0
            )
          );


        const nextIndex =
          Math.min(
            currentIndex + 1,
            Math.max(
              count - 1,
              0
            )
          );


        const interpolation =
          focusPosition -
          currentIndex;


        const currentCard =
          layout[currentIndex] || {
            x: 0,
            y: 0,
            z: 0,
          };


        const nextCard =
          layout[nextIndex] ||
          currentCard;


        /*
         * Interpolate between two events.
         */
        const targetCardX =
          lerp(
            currentCard.x,
            nextCard.x,
            interpolation
          );


        const targetCardY =
          lerp(
            currentCard.y,
            nextCard.y,
            interpolation
          );


        const targetCardZ =
          lerp(
            currentCard.z,
            nextCard.z,
            interpolation
          );


        /* --------------------------------------------------------------------
           CAMERA POSITION
           -------------------------------------------------------------------- */

        /*
         * Small horizontal movement.
         *
         * The stage itself does NOT move.
         * Only the 3D world moves.
         */
        const targetCamX =
          -targetCardX *
          0.48;


        const targetCamY =
          -targetCardY *
          0.1;


        /*
         * This is the main forward movement.
         */
        const targetCamZ =
          -targetCardZ -
          CAMERA_DISTANCE;


        /* --------------------------------------------------------------------
           CAMERA SCALE — zoom IN when parked on a card, pull back
           while travelling between them.
           -------------------------------------------------------------------- */

        /*
         * proximityToCard: 1 exactly when a card is in focus
         * (interpolation is 0 or 1), 0 exactly halfway between two
         * cards (interpolation 0.5). This is the inverse of the old
         * sin() pulse, which zoomed IN mid-transition and reset to
         * baseline ON the card — backwards from what we want here.
         */
        const proximityToCard =
          1 -
          2 *
          Math.min(
            interpolation,
            1 - interpolation
          );


        /*
         * Zoom in close on the focused card, ease back out to take
         * in more of the hallway (and the next card swinging into
         * view at its angle) while travelling.
         */
        const ZOOM_IN_AMOUNT = 0.24;
        const ZOOM_OUT_AMOUNT = 0.08;

        const targetScale =
          1 -
          ZOOM_OUT_AMOUNT +
          proximityToCard *
          (ZOOM_IN_AMOUNT + ZOOM_OUT_AMOUNT);


        /* --------------------------------------------------------------------
           CAMERA ROTATION
           -------------------------------------------------------------------- */

        const targetRotationX =
          Math.sin(
            interpolation *
            Math.PI
          ) * 1.8;


        const targetRotationY =
          Math.sin(
            progress *
            Math.PI *
            2
          ) * 1.8;


        /* --------------------------------------------------------------------
           SMOOTHING
           -------------------------------------------------------------------- */

        const smooth =
          smoothStateRef.current;


        const smoothing =
          0.075;


        smooth.camX =
          lerp(
            smooth.camX,
            targetCamX,
            smoothing
          );


        smooth.camY =
          lerp(
            smooth.camY,
            targetCamY,
            smoothing
          );


        smooth.camZ =
          lerp(
            smooth.camZ,
            targetCamZ,
            smoothing
          );


        smooth.scale =
          lerp(
            smooth.scale,
            targetScale,
            smoothing
          );


        smooth.rotationX =
          lerp(
            smooth.rotationX,
            targetRotationX,
            smoothing
          );


        smooth.rotationY =
          lerp(
            smooth.rotationY,
            targetRotationY,
            smoothing
          );


        /* --------------------------------------------------------------------
           APPLY SWAY
           -------------------------------------------------------------------- */

        if (swayRef.current) {

          swayRef.current.style.transform =
            `
              rotateX(
                ${smooth.rotationX.toFixed(2)}deg
              )
              rotateY(
                ${smooth.rotationY.toFixed(2)}deg
              )
            `;

        }


        /* --------------------------------------------------------------------
           APPLY DOLLY
           -------------------------------------------------------------------- */

        if (dollyRef.current) {

          dollyRef.current.style.transform =
            `
              translate3d(
                ${smooth.camX.toFixed(1)}px,
                ${smooth.camY.toFixed(1)}px,
                ${smooth.camZ.toFixed(1)}px
              )
              scale(
                ${smooth.scale.toFixed(3)}
              )
            `;

        }


        frameId =
          requestAnimationFrame(
            animate
          );
      };


    frameId =
      requestAnimationFrame(
        animate
      );


    return () => {

      cancelAnimationFrame(
        frameId
      );

    };

  }, [
    layout,
    count,
  ]);


  /* ==========================================================================
     NAVIGATION
     ========================================================================== */

  const navigate =
    (direction) => {

      const nextIndex =
        clamp(
          activeIndex +
            direction,

          0,
          count - 1
        );


      const section =
        sectionRef.current;


      if (!section) {
        return;
      }


      const scrollDistance =
        Math.max(
          1,
          section.offsetHeight -
            window.innerHeight
        );


      const sectionTop =
        window.scrollY +
        section.getBoundingClientRect().top;


      const targetScroll =
        sectionTop +
        (
          nextIndex /
          Math.max(
            count - 1,
            1
          )
        ) *
        scrollDistance;


      if (window.lenis) {

        window.lenis.scrollTo(
          targetScroll,
          {
            duration: 1.25,

            easing:
              (t) =>
                1 -
                Math.pow(
                  1 - t,
                  4
                ),
          }
        );

      } else {

        window.scrollTo({
          top:
            targetScroll,

          behavior:
            'smooth',
        });

      }

    };


  /* ==========================================================================
     ACTIVE CARD
     ========================================================================== */

  const activeCard =
    cards[activeIndex];


  /* ==========================================================================
     IMPORTANT:
     EXACT SCROLL HEIGHT
     ========================================================================== */

  /*
   * For N cards:
   *
   * 1 card  = 100vh
   * 2 cards = 200vh
   * 6 cards = 600vh
   *
   * The sticky stage itself is always exactly 100vh.
   */
  const sectionHeight =
    `${Math.max(count, 1) * 100}vh`;


  /* ==========================================================================
     RENDER
     ========================================================================== */

  return (

    <section
      ref={sectionRef}
      className="spatial-events"
      id="spatial-events"
      style={{
        height:
          sectionHeight,
      }}
    >

      {/* ======================================================================
          FIXED VISUAL STAGE
          ====================================================================== */}

      <div
        className="spatial-sticky-wrapper"
      >

        {/* --------------------------------------------------------------------
            BACKGROUND
            -------------------------------------------------------------------- */}

        <div
          className="spatial-bg-gradient"
          aria-hidden="true"
        />


        <div
          className="spatial-skyline"
          aria-hidden="true"
        />


        {/* --------------------------------------------------------------------
            FIXED FLOOR
            -------------------------------------------------------------------- */}

        <div
          className="spatial-floor-wrap"
          aria-hidden="true"
        >

          <div
            className="spatial-floor"
          />

        </div>


        <div
          className="spatial-vignette"
          aria-hidden="true"
        />


        {/* ====================================================================
            HEADER
            ==================================================================== */}

        <div
          className="spatial-header"
        >

          <span
            className="spatial-eyebrow"
          >
            Curated Experiences
          </span>


          <h2
            className="spatial-title"
          >
            Events in{' '}

            <span
              className="spatial-accent"
            >
              Motion
            </span>
          </h2>


          <p
            className="spatial-subtitle"
          >
            Explore our collection of
            premium events through an
            immersive 3D experience
          </p>

        </div>


        {/* ====================================================================
            3D VIEWPORT
            ==================================================================== */}

        <div
          className="spatial-viewport"
        >

          <div
            className="spatial-scene"
          >

            {/* --------------------------------------------------------------
                ROTATION ONLY
                -------------------------------------------------------------- */}

            <div
              ref={swayRef}
              className="spatial-camera-sway"
            >

              {/* ------------------------------------------------------------
                  CAMERA / DOLLY
                  ------------------------------------------------------------ */}

              <div
                ref={dollyRef}
                className="spatial-camera-dolly"
              >

                {/* ----------------------------------------------------------
                    3D WORLD
                    ---------------------------------------------------------- */}

                <div
                  className="spatial-world"
                >

                  {/* ========================================================
                      GOLD STAGE LIGHTS
                      ======================================================== */}

                  <div
                    className="spatial-neon-bars"
                    aria-hidden="true"
                  >

                    {neonBars.map(
                      (
                        bar,
                        index
                      ) => (

                        <div
                          key={index}
                          className="spatial-neon-bar"
                          style={{
                            left:
                              `calc(
                                50% +
                                ${
                                  bar.side *
                                  bar.xOffset
                                }px
                              )`,

                            background:
                              bar.color,

                            transform:
                              `translate3d(
                                0,
                                0,
                                ${bar.z}px
                              )`,
                          }}
                        />

                      )
                    )}

                  </div>


                  {/* ========================================================
                      EVENT CARDS
                      ======================================================== */}

                  {cards.map(
                    (
                      card,
                      index
                    ) => {

                      const position =
                        layout[index];


                      const isActive =
                        index ===
                        activeIndex;


                      const isNear =
                        Math.abs(
                          index -
                            activeIndex
                        ) <= 1;


                      return (

                        <article
                          key={
                            card.id ||
                            index
                          }

                          className={`
                            spatial-card
                            ${
                              isActive
                                ? 'is-active'
                                : ''
                            }
                            ${
                              isNear
                                ? 'is-near'
                                : ''
                            }
                          `}

                          style={{
                            transform:
                              `
                                translate3d(
                                  ${position.x}px,
                                  ${position.y}px,
                                  ${position.z}px
                                )
                                rotateY(
                                  ${position.rotY}deg
                                )
                              `,
                          }}

                          onClick={() =>
                            setActiveModalEvent(
                              card
                            )
                          }
                        >

                          <div
                            className="spatial-card-inner"
                          >

                            {/* ------------------------------------------------
                                IMAGE
                                ------------------------------------------------ */}

                            <div
                              className="spatial-card-media"

                              style={{
                                backgroundImage:
                                  `url("${card.image}")`,
                              }}

                              aria-hidden="true"
                            />


                            {/* ------------------------------------------------
                                SHEEN
                                ------------------------------------------------ */}

                            <div
                              className="spatial-card-sheen"
                              aria-hidden="true"
                            />


                            {/* ------------------------------------------------
                                SCRIM
                                ------------------------------------------------ */}

                            <div
                              className="spatial-card-scrim"
                              aria-hidden="true"
                            />


                            {/* ==================================================
                                DEFAULT CARD CONTENT
                                ================================================== */}

                            <div
                              className="
                                spatial-card-content
                                spatial-card-content--default
                              "
                            >

                              <div
                                className="spatial-card-brand"
                              >

                                <span
                                  className="spatial-brand-name"
                                >
                                  EventSphere
                                </span>


                                <span
                                  className="spatial-brand-marker"
                                >
                                  ◆
                                </span>

                              </div>


                              <div
                                className="spatial-card-category"
                              >
                                {card.category}
                              </div>

                            </div>


                            {/* ==================================================
                                ACTIVE CARD CONTENT
                                ================================================== */}

                            <div
                              className="
                                spatial-card-content
                                spatial-card-content--active
                              "
                            >

                              <div
                                className="spatial-card-category"
                              >
                                {card.category}
                              </div>


                              <div
                                className="spatial-card-title"
                              >
                                {card.title}
                              </div>


                              <div
                                className="spatial-card-tagline"
                              >
                                {
                                  card.tagline ||
                                  card.description
                                }
                              </div>


                              <button
                                type="button"
                                className="spatial-card-btn"

                                onClick={(event) => {

                                  event.stopPropagation();

                                  setActiveModalEvent(
                                    card
                                  );

                                }}
                              >

                                <span>
                                  View Details
                                </span>

                                <ArrowUpRight
                                  className="spatial-btn-icon"
                                />

                              </button>

                            </div>


                            {/* ------------------------------------------------
                                CORNER DETAILS
                                ------------------------------------------------ */}

                            <div
                              className="
                                spatial-card-corner
                                spatial-card-corner--tl
                              "
                              aria-hidden="true"
                            />

                            <div
                              className="
                                spatial-card-corner
                                spatial-card-corner--tr
                              "
                              aria-hidden="true"
                            />

                            <div
                              className="
                                spatial-card-corner
                                spatial-card-corner--bl
                              "
                              aria-hidden="true"
                            />

                            <div
                              className="
                                spatial-card-corner
                                spatial-card-corner--br
                              "
                              aria-hidden="true"
                            />

                          </div>


                          {/* ------------------------------------------------
                              FLOOR SHADOW
                              ------------------------------------------------ */}

                          <div
                            className="spatial-card-plinth"
                            aria-hidden="true"
                          />

                        </article>

                      );

                    }
                  )}

                </div>

              </div>

            </div>

          </div>


          {/* ------------------------------------------------------------------
              CENTRAL GOLD LIGHT
              ------------------------------------------------------------------ */}

          <div
            className="spatial-core-glow"
            aria-hidden="true"
          />

        </div>


        {/* ====================================================================
            INFORMATION PANEL
            ==================================================================== */}

        {activeCard && (

          <aside
            key={activeCard.id}
            className={`
              spatial-info-panel
              ${
                activeIndex % 2 === 0
                  ? 'panel-left'
                  : 'panel-right'
              }
            `}
          >

            <div
              className="spatial-panel-header"
            >

              <span
                className="spatial-panel-stage"
              >
                STAGE{' '}

                {String(
                  activeIndex + 1
                ).padStart(
                  2,
                  '0'
                )}
              </span>


              <span
                className="spatial-panel-divider"
              >
                •
              </span>


              <span
                className="spatial-panel-category"
              >
                {activeCard.category}
              </span>

            </div>


            <h3
              className="spatial-panel-title"
            >
              {activeCard.title}
            </h3>


            <p
              className="spatial-panel-desc"
            >
              {
                activeCard.tagline ||
                activeCard.description
              }
            </p>


            <div
              className="spatial-panel-meta"
            >

              <span>
                CURATED EVENT
              </span>

              <span
                className="meta-line"
              />

              <span>
                3D EXPERIENCE
              </span>

            </div>


            <button
              type="button"
              className="spatial-panel-cta"

              onClick={() =>
                setActiveModalEvent(
                  activeCard
                )
              }
            >

              <span>
                Explore Event
              </span>

              <ArrowUpRight
                className="spatial-cta-icon"
              />

            </button>

          </aside>

        )}


        {/* ====================================================================
            NAVIGATION
            ==================================================================== */}

        <nav
          className="spatial-nav"
        >

          <button
            type="button"

            className="spatial-nav-btn"

            aria-label="Previous event"

            disabled={
              activeIndex <= 0
            }

            onClick={() =>
              navigate(-1)
            }
          >

            <ChevronLeft
              className="spatial-nav-icon"
            />

          </button>


          <span
            className="spatial-nav-counter"
          >

            <strong>
              {String(
                activeIndex + 1
              ).padStart(
                2,
                '0'
              )}
            </strong>

            <span
              className="spatial-nav-divider"
            >
              /
            </span>

            {String(
              count
            ).padStart(
              2,
              '0'
            )}

          </span>


          <button
            type="button"

            className="spatial-nav-btn"

            aria-label="Next event"

            disabled={
              activeIndex >=
              count - 1
            }

            onClick={() =>
              navigate(1)
            }
          >

            <ChevronRight
              className="spatial-nav-icon"
            />

          </button>

        </nav>


        {/* ====================================================================
            SCROLL HINT
            ==================================================================== */}

        {activeIndex === 0 && (

          <div
            className="spatial-scroll-hint"
          >

            <div
              className="spatial-scroll-text"
            >
              Scroll to explore
            </div>


            <div
              className="spatial-scroll-line"
            >

              <span />

            </div>

          </div>

        )}

      </div>

    </section>
  );
}

export default SpatialEvents;
