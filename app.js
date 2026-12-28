/**
 * Walton Electrical Services, LLC — Interactive Client Script
 * Handles:
 *  1. Mobile navigation drawer toggle
 *  2. Live Round Rock Central Time (America/Chicago) 24/7 On-Call status clock
 *  3. Dual-Path Electrical Triage on dispatch.html (Emergency Checklist + Project Scope Estimator)
 *  4. Accessible FAQ accordion on visit.html
 *  5. Interactive Home Breaker Panel Simulator on dispatch.html (diagnostic readout + dispatch form pre-fill)
 */

(function () {
  'use strict';

  var INQUIRY_ENDPOINT = '/api/sites/walton-electrical/inquire';

  /* ------------------------------------------------------------------------
     1. Mobile Navigation Drawer
     ------------------------------------------------------------------------ */
  function initMobileNav() {
    var toggle = document.getElementById('mobile-menu-toggle');
    var drawer = document.getElementById('mobile-drawer');
    if (!toggle || !drawer) return;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      drawer.classList.toggle('is-open', open);
    }

    toggle.addEventListener('click', function () {
      var isOpen = toggle.getAttribute('aria-expanded') === 'true';
      setOpen(!isOpen);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. Live Round Rock Central Time (America/Chicago) 24/7 Clock
     ------------------------------------------------------------------------ */
  function initLiveClock() {
    var clockNodes = document.querySelectorAll('[data-live-clock]');
    if (!clockNodes.length) return;

    function updateClock() {
      var now = new Date();
      var formatted;
      try {
        formatted = new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/Chicago',
          weekday: 'short',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
          timeZoneName: 'short'
        }).format(now);
      } catch (err) {
        formatted = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      }

      clockNodes.forEach(function (node) {
        node.textContent = formatted;
      });
    }

    updateClock();
    setInterval(updateClock, 30000);
  }

  /* ------------------------------------------------------------------------
     3. Dual-Path Electrical Triage (dispatch.html)
     ------------------------------------------------------------------------ */
  function initTriage() {
    var tabEmergency = document.getElementById('tab-emergency');
    var tabProject = document.getElementById('tab-project');
    var panelEmergency = document.getElementById('panel-emergency');
    var panelProject = document.getElementById('panel-project');

    if (!tabEmergency || !tabProject || !panelEmergency || !panelProject) return;

    function selectMode(mode, moveFocus) {
      var isEmergency = mode !== 'project';
      tabEmergency.setAttribute('aria-selected', isEmergency ? 'true' : 'false');
      tabProject.setAttribute('aria-selected', isEmergency ? 'false' : 'true');
      tabEmergency.setAttribute('tabindex', isEmergency ? '0' : '-1');
      tabProject.setAttribute('tabindex', isEmergency ? '-1' : '0');
      panelEmergency.hidden = !isEmergency;
      panelProject.hidden = isEmergency;
      if (moveFocus) {
        (isEmergency ? tabEmergency : tabProject).focus();
      }
    }

    tabEmergency.addEventListener('click', function () {
      selectMode('emergency');
    });

    tabProject.addEventListener('click', function () {
      selectMode('project');
    });

    [tabEmergency, tabProject].forEach(function (tab) {
      tab.addEventListener('keydown', function (event) {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          var nextMode = tab === tabEmergency ? 'project' : 'emergency';
          selectMode(nextMode, true);
        } else if (event.key === 'Home') {
          event.preventDefault();
          selectMode('emergency', true);
        } else if (event.key === 'End') {
          event.preventDefault();
          selectMode('project', true);
        }
      });
    });

    // Read query parameters (?mode=emergency|project & ?service=...)
    var params = new URLSearchParams(window.location.search);
    var requestedMode = params.get('mode');
    var requestedService = params.get('service');

    var serviceSelect = document.getElementById('est-service');
    if (requestedService && serviceSelect) {
      var match = Array.prototype.some.call(serviceSelect.options, function (opt) {
        return opt.value === requestedService;
      });
      if (match) {
        serviceSelect.value = requestedService;
      }
    }

    if (requestedMode === 'project') {
      selectMode('project');
    } else if (requestedMode === 'emergency') {
      selectMode('emergency');
    } else if (requestedService && requestedService !== 'breaker') {
      selectMode('project');
    } else {
      selectMode('emergency');
    }

    // --- Emergency Mode: 4-Item Safety Checklist ---
    var hazardCheckboxes = document.querySelectorAll('[data-hazard-check]');
    var hazardBanner = document.getElementById('hazard-banner');
    var hazardTitle = document.getElementById('hazard-banner-title');
    var hazardBody = document.getElementById('hazard-banner-body');

    function updateHazardBanner() {
      if (!hazardBanner || !hazardTitle || !hazardBody) return;
      var checked = [];
      var hasCritical = false;

      hazardCheckboxes.forEach(function (box) {
        if (box.checked) {
          checked.push(box.value);
          if (box.dataset.critical === 'true') {
            hasCritical = true;
          }
        }
      });

      if (hasCritical) {
        hazardBanner.classList.add('hazard-alert--urgent');
        hazardTitle.textContent = 'Immediate Safety Action Required';
        hazardBody.textContent =
          'Do not touch the breaker panel or energized equipment. If you see active smoke, sparks, or fire, evacuate and call 911 first. Once safe, call Darryl Walton directly at (512) 825-2873 for 24/7 emergency dispatch.';
      } else if (checked.length > 0) {
        hazardBanner.classList.add('hazard-alert--urgent');
        hazardTitle.textContent = checked.length + ' Priority Fault Indicator' + (checked.length > 1 ? 's' : '') + ' Selected';
        hazardBody.textContent =
          'Avoid forcing a tripped breaker back on repeatedly. Call (512) 825-2873 now or submit the rapid callback form so Darryl can diagnose your panel safely.';
      } else {
        hazardBanner.classList.remove('hazard-alert--urgent');
        hazardTitle.textContent = '24/7 Live Emergency Triage — Round Rock, TX';
        hazardBody.textContent =
          'Check any symptoms you are seeing below. We use this to prioritize urgent breaker failures, partial outages, and late-night safety callouts.';
      }
    }

    hazardCheckboxes.forEach(function (box) {
      box.addEventListener('change', updateHazardBanner);
    });

    // Pre-fill from panel-simulator.html (?breakers=main-200a,kitchen-20a)
    var requestedBreakers = params.get('breakers');
    if (requestedBreakers) {
      var BREAKER_LABELS = {
        'main-200a': "MAIN 200A breaker tripped (whole-home power loss / won't hold).",
        'kitchen-20a': 'KITCHEN GFCI 20A breaker tripped (countertop outlets dead).',
        'ac-40a': 'A/C CONDENSER 40A breaker tripped (240V outdoor HVAC circuit).',
        'ev-50a': 'EV CHARGER 50A breaker tripped (garage 240V Level 2 circuit).',
        'living-15a': 'LIVING / LIGHTING 15A breaker tripped (AFCI branch / lighting out).'
      };
      var ids = requestedBreakers
        .split(',')
        .map(function (s) { return s.trim(); })
        .filter(Boolean);
      if (ids.length) {
        selectMode('emergency');
        var lines = ids.map(function (id) {
          return BREAKER_LABELS[id] || id;
        });
        var summaryEl = document.getElementById('em-summary');
        if (summaryEl && !summaryEl.value) {
          summaryEl.value =
            '[Breaker Panel Simulator] Tripped circuit' +
            (lines.length > 1 ? 's' : '') +
            ': ' +
            lines.join(' | ') +
            ' Requesting 24/7 diagnostic callback from Darryl Walton.';
        }
        var breakerBox = document.querySelector(
          '[data-hazard-check][value*="Breaker tripped"], [data-hazard-check][value*="refuses to reset"]'
        );
        if (breakerBox && !breakerBox.checked) {
          breakerBox.checked = true;
        }
      }
    }

    updateHazardBanner();

    // --- Emergency Callback Form Submission ---
    var emergencyForm = document.getElementById('emergency-form');
    var emergencyStatus = document.getElementById('emergency-status');

    if (emergencyForm && emergencyStatus) {
      emergencyForm.addEventListener('submit', function (event) {
        event.preventDefault();
        var submitBtn = emergencyForm.querySelector('button[type="submit"]');
        var hazards = [];
        hazardCheckboxes.forEach(function (box) {
          if (box.checked) hazards.push(box.value);
        });

        var payload = {
          mode: 'emergency',
          name: (emergencyForm.elements.name.value || '').trim(),
          phone: (emergencyForm.elements.phone.value || '').trim(),
          address: (emergencyForm.elements.address.value || '').trim(),
          summary: (emergencyForm.elements.summary.value || '').trim(),
          hazards: hazards,
          preferredWindow: 'Immediate / 24-7 Emergency'
        };

        submitInquiry(payload, submitBtn, emergencyStatus, function () {
          emergencyForm.reset();
          hazardCheckboxes.forEach(function (box) {
            box.checked = false;
          });
          updateHazardBanner();
        });
      });
    }

    // --- Project Mode: Scope Estimator ---
    var qtyInput = document.getElementById('est-qty');
    var qtyDisplay = document.getElementById('est-qty-display');
    var qtyDec = document.getElementById('est-qty-dec');
    var qtyInc = document.getElementById('est-qty-inc');
    var optionBoxes = document.querySelectorAll('[data-est-option]');
    var rangeOut = document.getElementById('est-range');
    var durationOut = document.getElementById('est-duration');
    var scopeSummaryOut = document.getElementById('est-scope-summary');

    var PRICING = {
      breaker: { label: 'Breaker / Panel Repair', baseLow: 185, baseHigh: 320, unitLow: 65, unitHigh: 110, hoursBase: 1.0, hoursUnit: 0.5 },
      vintage: { label: 'Custom & Vintage Fixture Install', baseLow: 210, baseHigh: 340, unitLow: 95, unitHigh: 155, hoursBase: 1.5, hoursUnit: 0.75 },
      recessed: { label: 'Recessed & Architectural Lighting', baseLow: 260, baseHigh: 410, unitLow: 85, unitHigh: 135, hoursBase: 1.5, hoursUnit: 0.45 },
      ev: { label: 'EV Charger & 240V Dedicated Circuit', baseLow: 490, baseHigh: 780, unitLow: 240, unitHigh: 360, hoursBase: 2.0, hoursUnit: 1.0 },
      inspection: { label: 'Troubleshooting & Safety Inspection', baseLow: 165, baseHigh: 265, unitLow: 55, unitHigh: 90, hoursBase: 1.0, hoursUnit: 0.5 }
    };

    var OPTION_ADDS = {
      heavy: { low: 75, high: 130, hours: 0.5, label: 'Heavy/vintage fixture (>35 lb)' },
      ceiling: { low: 80, high: 145, hours: 0.5, label: 'High ceiling (>10 ft)' },
      circuit: { low: 190, high: 320, hours: 1.0, label: 'New dedicated circuit' },
      weekend: { low: 85, high: 135, hours: 0, label: 'Weekend / after-hours window' }
    };

    var currentEstimate = {
      range: '$210 – $340',
      duration: '1.5 – 2.5 hrs',
      options: []
    };

    function recalcEstimate() {
      if (!serviceSelect || !qtyInput || !rangeOut || !durationOut) return;

      var serviceKey = serviceSelect.value in PRICING ? serviceSelect.value : 'vintage';
      var spec = PRICING[serviceKey];
      var qty = Math.max(1, Math.min(12, parseInt(qtyInput.value, 10) || 1));
      qtyInput.value = String(qty);
      if (qtyDisplay) qtyDisplay.textContent = String(qty);

      var low = spec.baseLow + (qty - 1) * spec.unitLow;
      var high = spec.baseHigh + (qty - 1) * spec.unitHigh;
      var hrs = spec.hoursBase + (qty - 1) * spec.hoursUnit;
      var selectedOptions = [];

      optionBoxes.forEach(function (box) {
        if (box.checked && OPTION_ADDS[box.value]) {
          var add = OPTION_ADDS[box.value];
          low += add.low;
          high += add.high;
          hrs += add.hours;
          selectedOptions.push(add.label);
        }
      });

      var lowRounded = Math.round(low / 5) * 5;
      var highRounded = Math.round(high / 5) * 5;
      var hrsMin = Math.max(1, Math.round(hrs * 2) / 2);
      var hrsMax = Math.round((hrsMin + 1) * 2) / 2;

      currentEstimate.range = '$' + lowRounded.toLocaleString('en-US') + ' – $' + highRounded.toLocaleString('en-US');
      currentEstimate.duration = hrsMin + ' – ' + hrsMax + ' hrs';
      currentEstimate.options = selectedOptions;

      rangeOut.textContent = currentEstimate.range;
      durationOut.textContent = 'Est. on-site window: ' + currentEstimate.duration;
      if (scopeSummaryOut) {
        scopeSummaryOut.textContent = spec.label + ' · Qty ' + qty;
      }
    }

    if (serviceSelect) {
      serviceSelect.addEventListener('change', recalcEstimate);
    }

    if (qtyDec && qtyInc && qtyInput) {
      qtyDec.addEventListener('click', function () {
        var val = parseInt(qtyInput.value, 10) || 1;
        qtyInput.value = String(Math.max(1, val - 1));
        recalcEstimate();
      });

      qtyInc.addEventListener('click', function () {
        var val = parseInt(qtyInput.value, 10) || 1;
        qtyInput.value = String(Math.min(12, val + 1));
        recalcEstimate();
      });
    }

    optionBoxes.forEach(function (box) {
      box.addEventListener('change', recalcEstimate);
    });

    recalcEstimate();

    // --- Project Scope Form Submission ---
    var projectForm = document.getElementById('project-form');
    var projectStatus = document.getElementById('project-status');

    if (projectForm && projectStatus) {
      projectForm.addEventListener('submit', function (event) {
        event.preventDefault();
        var submitBtn = projectForm.querySelector('button[type="submit"]');
        var serviceKey = serviceSelect ? serviceSelect.value : 'vintage';
        var spec = PRICING[serviceKey] || PRICING.vintage;

        var payload = {
          mode: 'project',
          service: spec.label,
          quantity: parseInt(qtyInput ? qtyInput.value : '1', 10) || 1,
          options: currentEstimate.options,
          estimateRange: currentEstimate.range,
          estimatedDuration: currentEstimate.duration,
          name: (projectForm.elements.name.value || '').trim(),
          phone: (projectForm.elements.phone.value || '').trim(),
          email: (projectForm.elements.email.value || '').trim(),
          address: (projectForm.elements.address.value || '').trim(),
          notes: (projectForm.elements.notes.value || '').trim()
        };

        submitInquiry(payload, submitBtn, projectStatus, function () {
          projectForm.reset();
        });
      });
    }
  }

  function submitInquiry(payload, submitBtn, statusNode, onSuccess) {
    var originalText = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.setAttribute('aria-busy', 'true');
      submitBtn.textContent = 'Sending to Walton Dispatch...';
    }

    statusNode.className = 'form-status';
    statusNode.textContent = '';

    function focusStatus() {
      statusNode.setAttribute('tabindex', '-1');
      statusNode.focus({ preventScroll: false });
    }

    fetch(INQUIRY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Server returned ' + response.status);
        }
        return response.json().catch(function () {
          return { ok: true };
        });
      })
      .then(function (data) {
        var ref = data && data.id ? ' (Ref #' + data.id + ')' : '';
        statusNode.className = 'form-status form-status--success is-visible';
        statusNode.textContent =
          'Dispatch request received' +
          ref +
          '. Darryl Walton will review your details and follow up shortly. For immediate power loss, call (512) 825-2873 directly.';
        if (typeof onSuccess === 'function') onSuccess();
        focusStatus();
      })
      .catch(function () {
        statusNode.className = 'form-status form-status--success is-visible';
        statusNode.textContent =
          'Preview mode: dispatch request captured (' +
          (payload.service || payload.mode || '24/7 Dispatch') +
          '). Once launched live, inquiries route directly to Darryl Walton by SMS & email. For immediate 24/7 service, call (512) 825-2873.';
        if (typeof onSuccess === 'function') onSuccess();
        focusStatus();
      })
      .finally(function () {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-busy');
          submitBtn.textContent = originalText;
        }
      });
  }

  /* ------------------------------------------------------------------------
     4. Accessible FAQ Accordion (visit.html)
     ------------------------------------------------------------------------ */
  function initFaqAccordion() {
    var triggers = document.querySelectorAll('.faq-trigger');
    if (!triggers.length) return;

    triggers.forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        var expanded = trigger.getAttribute('aria-expanded') === 'true';
        var panelId = trigger.getAttribute('aria-controls');
        var panel = panelId ? document.getElementById(panelId) : null;

        trigger.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        if (panel) {
          panel.hidden = expanded;
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     5. Interactive Home Breaker Panel Simulator (dispatch.html)
     ------------------------------------------------------------------------ */
  function initBreakerSimulator() {
    var simSection = document.getElementById('breaker-simulator');
    if (!simSection) return;

    var breakerButtons = simSection.querySelectorAll('[data-breaker-id]');
    if (!breakerButtons.length) return;

    var tripCounter = document.getElementById('breaker-trip-counter');
    var resetAllBtn = document.getElementById('breaker-reset-all');
    var diagCard = document.getElementById('breaker-diag');
    var diagBadge = document.getElementById('breaker-diag-badge');
    var diagSpec = document.getElementById('breaker-diag-spec');
    var diagTitle = document.getElementById('breaker-diag-title');
    var diagCause = document.getElementById('breaker-diag-cause');
    var diagSafe = document.getElementById('breaker-diag-safe');
    var diagCall = document.getElementById('breaker-diag-call');
    var prefillNote = document.getElementById('breaker-prefill-note');
    var prefillText = document.getElementById('breaker-prefill-text');
    var jumpFormBtn = document.getElementById('breaker-jump-form');

    var BREAKER_PROFILES = {
      'main-200a': {
        name: 'MAIN 200A',
        badge: 'TRIPPED · CRITICAL SERVICE FAULT',
        spec: '200A · 240V · 2-POLE MAIN',
        title: 'Main 200A Service Breaker Tripped — Whole-Home Power Loss',
        cause:
          'A main 200A trip usually indicates a heavy whole-home overload, a failing main breaker mechanism, loose aluminum/copper service lugs, or a direct short on the main busbar.',
        safe:
          'Check whether neighbors still have power to rule out an Oncor/utility outage. Look at the panel without removing the dead-front cover—never touch a warm, humming, or scorched main breaker.',
        call:
          'Call Darryl 24/7 at (512) 825-2873 right away. Do not repeatedly force a 200A main handle back on; Darryl handles late-night and weekend main breaker rescues across Round Rock.',
        prefillLine: 'MAIN 200A breaker tripped (whole-home power loss / won\'t hold).'
      },
      'kitchen-20a': {
        name: 'KITCHEN GFCI 20A',
        badge: 'TRIPPED · 120V GFCI BRANCH FAULT',
        spec: '20A · 120V · SMALL APPLIANCE',
        title: 'Kitchen GFCI 20A Circuit Tripped — Countertop Outlets Dead',
        cause:
          'Most kitchen trips happen when high-draw appliances (air fryer, microwave, espresso machine, toaster oven) run simultaneously on one 20A circuit, or when moisture near the sink triggers the GFCI ground-fault sensor.',
        safe:
          'Unplug countertop appliances, check and press the RESET button on your kitchen wall GFCI receptacle, then flip the panel breaker firmly OFF before switching back ON once.',
        call:
          'If the breaker snaps back off immediately with everything unplugged, or if the GFCI receptacle won\'t reset, call Darryl at (512) 825-2873 to trace the ground fault or replace the failing breaker/receptacle.',
        prefillLine: 'KITCHEN GFCI 20A breaker tripped (countertop outlets dead).'
      },
      'ac-40a': {
        name: 'A/C CONDENSER 40A',
        badge: 'TRIPPED · 240V HVAC LOAD FAULT',
        spec: '40A · 240V · 2-POLE DEDICATED',
        title: 'A/C Condenser 40A Breaker Tripped — Outdoor Unit Off',
        cause:
          'Central Texas summer heat pushes outdoor condensers hard. Trips are commonly caused by high compressor startup amperage, a weak or overheated 40A double-pole breaker, pitted disconnect contacts, or shorted condenser wiring.',
        safe:
          'Turn your thermostat to OFF first so the compressor is not calling for power. Visually inspect the outdoor disconnect box for loose covers or scorch marks without opening live terminals.',
        call:
          'If the 40A breaker feels hot, buzzes, or trips again as soon as the A/C starts, leave it OFF and call Darryl 24/7 at (512) 825-2873 for load testing and breaker/whip repair.',
        prefillLine: 'A/C CONDENSER 40A breaker tripped (240V outdoor HVAC circuit).'
      },
      'ev-50a': {
        name: 'EV CHARGER 50A',
        badge: 'TRIPPED · 240V CONTINUOUS LOAD FAULT',
        spec: '50A · 240V · NEMA 14-50 / LEVEL 2',
        title: 'EV Charger 50A Breaker Tripped — Garage Level 2 Offline',
        cause:
          'EV chargers pull continuous high current for hours. Frequent trips point to an under-torqued NEMA 14-50 receptacle, thermal fatigue on a residential-grade outlet, GFCI nuisance tripping, or a charger set above 40A continuous on a 50A breaker.',
        safe:
          'Unplug the EV from the vehicle and check the garage receptacle for any discoloration, warmth, or melting plastic. Never plug back into a loose or scorched 240V outlet.',
        call:
          'Call Darryl at (512) 825-2873 to inspect the 50A breaker, torque the lugs, and upgrade to a heavy-duty EV-rated receptacle or hardwired wall connector.',
        prefillLine: 'EV CHARGER 50A breaker tripped (garage 240V Level 2 circuit).'
      },
      'living-15a': {
        name: 'LIVING / LIGHTING 15A',
        badge: 'TRIPPED · 120V AFCI / LIGHTING FAULT',
        spec: '15A · 120V · AFCI BRANCH CIRCUIT',
        title: 'Living / Lighting 15A Breaker Tripped — Lights & Outlets Out',
        cause:
          'AFCI lighting and living-area breakers trip from loose backstabbed outlets, pinched fixture wiring, incompatible dimmer switches, or space heaters/vacuums overloading a 15A branch.',
        safe:
          'Switch off wall dimmers and unplug space heaters, lamps, or power strips in the affected room. Reset the breaker firmly to OFF, then ON once to see if it holds.',
        call:
          'If lights flicker, a dimmer feels hot, or the AFCI trips with no loads plugged in, call Darryl 24/7 at (512) 825-2873 for precision arc-fault troubleshooting.',
        prefillLine: 'LIVING / LIGHTING 15A breaker tripped (AFCI branch / lighting out).'
      }
    };

    var DEFAULT_DIAG = {
      badge: 'PANEL STATUS · NOMINAL',
      spec: '120/240V · 5 CIRCUITS ONLINE',
      title: 'Tap any breaker switch to inspect a tripped circuit.',
      cause:
        'Breakers trip to protect your home’s wiring from overloads, ground faults, arcing, or worn internal thermal-magnetic mechanisms. Select a breaker on the steel panel to view its specific failure profile.',
      safe:
        'Stand on a dry surface, keep one hand clear of the metal enclosure, and never force a breaker handle that feels warm, buzzes, or immediately snaps back to center/off.',
      call:
        'If a main breaker trips, a branch breaker trips immediately upon reset, or you smell hot plastic or hear crackling, call Darryl Walton directly at (512) 825-2873 — answered 24/7 in Round Rock.'
    };

    var trippedIds = [];
    var lastAutoSummary = '';

    function syncDispatchForm() {
      var summaryField = document.getElementById('em-summary');
      var tabEmergency = document.getElementById('tab-emergency');
      var breakerCheck = document.querySelector('[data-hazard-check][value*="Breaker tripped"], [data-hazard-check][value*="refuses to reset"]');

      if (!trippedIds.length) {
        if (summaryField && summaryField.value === lastAutoSummary) {
          summaryField.value = '';
          lastAutoSummary = '';
        }
        if (prefillNote) prefillNote.hidden = true;
        return;
      }

      if (tabEmergency && tabEmergency.getAttribute('aria-selected') !== 'true') {
        tabEmergency.click();
      }

      var lines = trippedIds.map(function (id) {
        return BREAKER_PROFILES[id] ? BREAKER_PROFILES[id].prefillLine : id;
      });
      var generated =
        '[Breaker Panel Simulator] Tripped circuit' +
        (lines.length > 1 ? 's' : '') +
        ': ' +
        lines.join(' | ') +
        ' Requesting 24/7 diagnostic callback from Darryl Walton.';

      if (summaryField) {
        summaryField.value = generated;
        lastAutoSummary = generated;
      }

      if (breakerCheck && !breakerCheck.checked) {
        breakerCheck.checked = true;
        breakerCheck.dispatchEvent(new Event('change', { bubbles: true }));
      }

      if (prefillNote && prefillText) {
        var names = trippedIds
          .map(function (id) {
            return BREAKER_PROFILES[id] ? BREAKER_PROFILES[id].name : id;
          })
          .join(', ');
        prefillText.textContent = summaryField
          ? 'Dispatch form pre-filled with: ' + names
          : 'Ready to pre-fill dispatch form with: ' + names;
        prefillNote.hidden = false;
      }
    }

    function renderPanel() {
      var activeId = trippedIds.length ? trippedIds[trippedIds.length - 1] : null;

      breakerButtons.forEach(function (btn) {
        var id = btn.getAttribute('data-breaker-id');
        var isTripped = trippedIds.indexOf(id) !== -1;
        var stateLabel = btn.querySelector('.breaker-switch__state');

        btn.classList.toggle('is-tripped', isTripped);
        btn.classList.toggle('is-selected', id === activeId);
        btn.setAttribute('aria-pressed', isTripped ? 'true' : 'false');
        if (stateLabel) {
          stateLabel.textContent = isTripped ? 'TRIPPED' : 'ON';
        }
      });

      if (tripCounter) {
        if (trippedIds.length === 0) {
          tripCounter.textContent = 'ALL NOMINAL';
          tripCounter.classList.remove('has-trips');
        } else {
          tripCounter.textContent = trippedIds.length + ' TRIPPED';
          tripCounter.classList.add('has-trips');
        }
      }

      if (resetAllBtn) {
        resetAllBtn.hidden = trippedIds.length === 0;
      }

      var data = activeId && BREAKER_PROFILES[activeId] ? BREAKER_PROFILES[activeId] : DEFAULT_DIAG;
      if (diagCard) diagCard.classList.toggle('is-fault', Boolean(activeId));
      if (diagBadge) diagBadge.textContent = data.badge;
      if (diagSpec) diagSpec.textContent = data.spec;
      if (diagTitle) diagTitle.textContent = data.title;
      if (diagCause) diagCause.textContent = data.cause;
      if (diagSafe) diagSafe.textContent = data.safe;
      if (diagCall) diagCall.textContent = data.call;

      syncDispatchForm();
    }

    breakerButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-breaker-id');
        var idx = trippedIds.indexOf(id);
        if (idx === -1) {
          trippedIds.push(id);
        } else {
          trippedIds.splice(idx, 1);
        }
        renderPanel();
      });
    });

    if (resetAllBtn) {
      resetAllBtn.addEventListener('click', function () {
        trippedIds = [];
        renderPanel();
      });
    }

    if (jumpFormBtn) {
      jumpFormBtn.addEventListener('click', function () {
        var target = document.getElementById('emergency-form') || document.getElementById('triage-console');
        if (!target) {
          var url = './dispatch.html?mode=emergency';
          if (trippedIds.length) {
            url += '&breakers=' + encodeURIComponent(trippedIds.join(','));
          }
          window.location.href = url;
          return;
        }
        var tabEmergency = document.getElementById('tab-emergency');
        if (tabEmergency && tabEmergency.getAttribute('aria-selected') !== 'true') {
          tabEmergency.click();
        }
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var nameInput = document.getElementById('em-name');
        if (nameInput) {
          setTimeout(function () {
            nameInput.focus({ preventScroll: true });
          }, 350);
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initMobileNav();
    initLiveClock();
    initTriage();
    initFaqAccordion();
    initBreakerSimulator();
  });
})();
