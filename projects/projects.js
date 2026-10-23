/**
 * Projects page — scroll progress, ticker skew, and the pinned project reel.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var gsap = window.gsap;
  var ScrollTrigger = window.ScrollTrigger;
  if (!gsap || !ScrollTrigger) {
    root.classList.add('reduce');
    root.classList.remove('will-reel');
    gsap = null;
  }

  var reduce = root.classList.contains('reduce');
  var reel = document.querySelector('.reel');
  var sticky = document.querySelector('.reel__sticky');
  var frames = Array.prototype.slice.call(document.querySelectorAll('.frame'));
  var railLinks = Array.prototype.slice.call(document.querySelectorAll('.rail a'));
  var fill = document.querySelector('.rail__line-fill');
  var wideQuery = window.matchMedia('(min-width: 900px)');
  var ctx = null;
  var trigger = null;
  var stackedObserver = null;

  function setActive(index) {
    frames.forEach(function (frame, i) {
      frame.classList.toggle('is-active', i === index);
    });
    railLinks.forEach(function (link, i) {
      if (i === index) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }

  function setFill(amount) {
    if (!fill) return;
    fill.style.transform = 'scaleY(' + Math.max(0, Math.min(1, amount)) + ')';
  }

  function watchStacked() {
    if (stackedObserver) stackedObserver.disconnect();
    if (!('IntersectionObserver' in window)) {
      setActive(0);
      return;
    }
    stackedObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var index = frames.indexOf(entry.target);
        if (index < 0) return;
        setActive(index);
        setFill(frames.length > 1 ? index / (frames.length - 1) : 1);
      });
    }, { rootMargin: '-42% 0px -42% 0px', threshold: 0 });
    frames.forEach(function (frame) { stackedObserver.observe(frame); });
  }

  function jump(index) {
    if (!trigger || !gsap || !window.ScrollToPlugin) {
      frames[index].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    var max = Math.max(frames.length - 1, 1);
    var y = trigger.start + ((trigger.end - trigger.start) * index) / max;
    gsap.to(window, {
      duration: 0.7,
      scrollTo: { y: y, autoKill: true },
      ease: 'power2.inOut'
    });
  }

  railLinks.forEach(function (link, i) {
    link.addEventListener('click', function (event) {
      if (!root.classList.contains('will-reel')) return;
      event.preventDefault();
      jump(i);
    });
  });

  function mountReel() {
    if (ctx) {
      ctx.revert();
      ctx = null;
      trigger = null;
    }
    if (stackedObserver) {
      stackedObserver.disconnect();
      stackedObserver = null;
    }

    var pin = wideQuery.matches && !reduce && gsap && frames.length > 1;
    root.classList.toggle('will-reel', pin);
    if (!pin) {
      if (gsap) frames.forEach(function (frame) { gsap.set(frame, { clearProps: 'all' }); });
      setActive(0);
      setFill(0);
      watchStacked();
      if (window.ScrollTrigger) ScrollTrigger.refresh();
      return;
    }

    ctx = gsap.context(function () {
      gsap.set(frames, { autoAlpha: 0, y: 28 });
      gsap.set(frames[0], { autoAlpha: 1, y: 0 });

      var tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: reel,
          start: 'top 72px',
          end: function () { return '+=' + window.innerHeight * (frames.length - 1); },
          pin: sticky,
          scrub: 0.6,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: function (self) {
            var index = Math.round(self.progress * (frames.length - 1));
            setActive(index);
            setFill(self.progress);
          }
        }
      });

      frames.forEach(function (frame, i) {
        if (i === 0) return;
        var at = i - 0.4;
        tl.to(frames[i - 1], { autoAlpha: 0, y: -20, duration: 0.4 }, at);
        tl.fromTo(frame,
          { autoAlpha: 0, y: 28 },
          { autoAlpha: 1, y: 0, duration: 0.4, immediateRender: false },
          at
        );
      });

      trigger = tl.scrollTrigger;
    }, reel);
  }

  function initProgress() {
    var bar = document.querySelector('.progress__bar');
    if (!bar) return;
    var paint = function () {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var amount = max > 0 ? window.scrollY / max : 0;
      bar.style.transform = 'scaleX(' + amount + ')';
    };
    paint();
    window.addEventListener('scroll', paint, { passive: true });
    window.addEventListener('resize', paint);
  }

  function initMotion() {
    if (reduce || !gsap || !ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    if (window.ScrollToPlugin) gsap.registerPlugin(ScrollToPlugin);
    root.classList.add('is-motion');

    gsap.fromTo('.hero__reveal',
      { y: 16, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.75, stagger: 0.07, ease: 'power3.out', delay: 0.05 }
    );

    gsap.fromTo('.hero__cue i',
      { scaleY: 1 },
      {
        scaleY: 0.25,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero',
          start: 'top top',
          end: 'bottom top',
          scrub: true
        }
      }
    );

    var track = document.querySelector('.ticker__track');
    if (track) {
      gsap.to(track, { xPercent: -50, ease: 'none', duration: 28, repeat: -1 });
      var proxy = { skew: 0 };
      var skewSetter = gsap.quickSetter('.ticker__group', 'skewX', 'deg');
      var clamp = gsap.utils.clamp(-8, 8);
      ScrollTrigger.create({
        onUpdate: function (self) {
          var skew = clamp(self.getVelocity() / -400);
          if (Math.abs(skew) > Math.abs(proxy.skew)) {
            proxy.skew = skew;
            gsap.to(proxy, {
              skew: 0,
              duration: 0.7,
              ease: 'power3',
              overwrite: true,
              onUpdate: function () { skewSetter(proxy.skew); }
            });
          }
        }
      });
    }

    gsap.utils.toArray('.reveal').forEach(function (el) {
      gsap.fromTo(el,
        { autoAlpha: 0, y: 24 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 88%' }
        }
      );
    });
  }

  initProgress();
  if (gsap && !reduce) initMotion();
  if (reel && frames.length) {
    mountReel();
    if (wideQuery.addEventListener) wideQuery.addEventListener('change', mountReel);
  }

  window.addEventListener('load', function () {
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  });
})();
