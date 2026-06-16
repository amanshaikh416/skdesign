// ==========================================================================
// Configurations & Globals
// ==========================================================================
const totalFrames = 240;
const images = [];
let loadedCount = 0;
let currentFrame = 0;
let targetFrame = 0;
const ease = 0.08; // Inertia coefficient (lower = smoother/slower, higher = faster response)

// Array to store exact background colors sampled dynamically from each frame image
const frameColors = new Array(totalFrames);
const colorCanvas = document.createElement('canvas');
colorCanvas.width = 1;
colorCanvas.height = 1;
const colorCtx = colorCanvas.getContext('2d');

// DOM Elements (Preloader overlay removed)

const canvas = document.getElementById('animation-canvas');
const ctx = canvas.getContext('2d');
const scrollContainer = document.getElementById('scroll-container');
const scrollPrompt = document.getElementById('scroll-prompt');

// Floating elements
const btnToggleSound = document.getElementById('btn-toggle-sound');
const btnScrollTop = document.getElementById('btn-scroll-top');
const ambientAudio = document.getElementById('ambient-audio');
const ambientGlow1 = document.getElementById('ambient-glow-1');
const ambientGlow2 = document.getElementById('ambient-glow-2');

// Cards
const cardHero = document.getElementById('card-hero');

// Auto Play State
let isPlaying = false;
let autoplayTimer = null;
let playbackSpeed = 1; // Speed multiplier for auto playback

// Sound State
let isSoundOn = false;

// Circle Progress Circumference (Preloader overlay removed)

// ==========================================================================
// 1. Preloading Logic
// ==========================================================================
function preloadImages() {
  for (let i = 1; i <= totalFrames; i++) {
    const img = new Image();
    const frameIndexStr = String(i).padStart(3, '0');
    img.src = `frames/ezgif-frame-${frameIndexStr}.jpg`;
    
    img.onload = () => {
      // Sample top-left corner color of the loaded frame image
      try {
        colorCtx.drawImage(img, 5, 5, 1, 1, 0, 0, 1, 1);
        const pixel = colorCtx.getImageData(0, 0, 1, 1).data;
        frameColors[i - 1] = `rgb(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`;
      } catch (err) {
        console.warn("Failed to sample frame color:", err);
        frameColors[i - 1] = i < 75 ? 'rgb(255, 249, 241)' : (i < 155 ? 'rgb(28, 34, 41)' : 'rgb(27, 35, 51)');
      }
      
      // Trigger redraw of frame 0 if it just loaded
      if (i === 1) {
        drawFrame(0);
      }
    };
    
    img.onerror = () => {
      frameColors[i - 1] = i < 75 ? 'rgb(255, 249, 241)' : (i < 155 ? 'rgb(28, 34, 41)' : 'rgb(27, 35, 51)');
    };
    
    images.push(img);
  }
}

// ==========================================================================
// 2. Start Application
// ==========================================================================
function startApp() {
  // Set up canvas sizing
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  
  // Set up scroll listener
  window.addEventListener('scroll', handleScroll);
  
  // Trigger initial render
  handleScroll();
  
  // Start animation loop
  requestAnimationFrame(animationLoop);
}

// ==========================================================================
// 3. Canvas Resizing and Drawing
// ==========================================================================
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  
  // Setup HD backing store
  canvas.width = rect.width * scale;
  canvas.height = rect.height * scale;
  ctx.scale(scale, scale);
  
  // Re-draw immediately on resize
  drawFrame(Math.round(currentFrame));
}

function drawFrame(frameIdx) {
  const img = images[frameIdx];
  if (!img || !img.complete) return;
  
  const rect = canvas.getBoundingClientRect();
  const cw = rect.width;
  const ch = rect.height;
  
  // Clear canvas
  ctx.clearRect(0, 0, cw, ch);
  
  // Draw current frame using "contain" fit inside canvas
  const imgRatio = img.width / img.height;
  const canvasRatio = cw / ch;
  let renderW, renderH;
  
  if (imgRatio > canvasRatio) {
    renderW = cw;
    renderH = cw / imgRatio;
  } else {
    renderH = ch;
    renderW = ch * imgRatio;
  }
  
  const rx = (cw - renderW) / 2;
  const ry = (ch - renderH) / 2;
  
  // Fill canvas margins with exact frame background color
  ctx.fillStyle = frameColors[frameIdx] || 'rgb(255, 249, 241)';
  ctx.fillRect(0, 0, cw, ch);
  
  ctx.drawImage(img, rx, ry, renderW, renderH);
}

// ==========================================================================
// 4. Scroll Tracking
// ==========================================================================
function handleScroll() {
  if (window.innerWidth < 768) {
    // Hide scroll prompt on mobile and bypass scroll calculation
    scrollPrompt.classList.add('hide');
    return;
  }

  const rect = scrollContainer.getBoundingClientRect();
  const containerHeight = rect.height;
  const viewportHeight = window.innerHeight;
  const totalScrubDistance = containerHeight - viewportHeight;
  
  const scrubbed = -rect.top;
  
  let progress = 0;
  if (totalScrubDistance > 0) {
    progress = Math.min(1, Math.max(0, scrubbed / totalScrubDistance));
  }
  
  // Map scroll progress to target frame index
  targetFrame = Math.min(totalFrames - 1, Math.max(0, Math.floor(progress * totalFrames)));
  
  // Hide scroll prompt on scroll inside the canvas wrapper
  if (scrubbed > 80) {
    scrollPrompt.classList.add('hide');
  } else if (scrubbed < 0) {
    scrollPrompt.classList.add('hide');
  } else {
    scrollPrompt.classList.remove('hide');
  }
}

// Slider functions removed (no longer used)// ==========================================================================
// 7. Event Listeners
// ==========================================================================

// Ambient sound toggling
btnToggleSound.addEventListener('click', () => {
  if (isSoundOn) {
    ambientAudio.pause();
    btnToggleSound.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
    isSoundOn = false;
  } else {
    ambientAudio.play().then(() => {
      btnToggleSound.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
      isSoundOn = true;
    }).catch(err => {
      console.warn("Audio play blocked by browser autoplay policy:", err);
      alert("Click anywhere on the screen first, then toggle sound.");
    });
  }
});

// Scroll to top button
btnScrollTop.addEventListener('click', () => {
  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
});

// ==========================================================================
// 5. Animation loop (Smooths scrolling via easing interpolation)
// ==========================================================================
let lastRenderedFrame = -1;
let mobileFrameTimer = 0;
let mobileFrameDirection = 1;

function animationLoop() {
  if (window.innerWidth < 768) {
    // Slowly loop the first 3 frames (indices 0, 1, 2) to look active
    mobileFrameTimer += 0.015; // Slow increment for smooth visual flow
    if (mobileFrameTimer >= 1) {
      targetFrame += mobileFrameDirection;
      if (targetFrame >= 2) {
        targetFrame = 2;
        mobileFrameDirection = -1;
      } else if (targetFrame <= 0) {
        targetFrame = 0;
        mobileFrameDirection = 1;
      }
      mobileFrameTimer = 0;
    }
  }

  const diff = targetFrame - currentFrame;
  
  if (Math.abs(diff) > 0.01) {
    currentFrame += diff * ease;
  } else {
    currentFrame = targetFrame;
  }
  
  const activeIdx = Math.round(currentFrame);
  
  if (activeIdx !== lastRenderedFrame) {
    drawFrame(activeIdx);
    updateActiveOverlays(activeIdx);
    lastRenderedFrame = activeIdx;
  }
  
  requestAnimationFrame(animationLoop);
}

// ==========================================================================
// 6. Overlay Animations & Visual Phase Highlighting
// ==========================================================================
function updateActiveOverlays(frameIdx) {
  // Hero Card is active for the first 60 frames (frames 0 - 59)
  if (frameIdx >= 0 && frameIdx <= 59) {
    cardHero.classList.add('active');
  } else {
    cardHero.classList.remove('active');
  }

  // Adjust theme light/dark body styles and ambient glow based on animation scroll frames
  if (frameIdx < 120) {
    document.body.classList.add('theme-light');
    setAmbientGlow(varColor('red'), varColor('orange'));
  } else if (frameIdx < 180) {
    document.body.classList.remove('theme-light');
    setAmbientGlow(varColor('orange'), varColor('blue'));
  } else {
    document.body.classList.remove('theme-light');
    setAmbientGlow(varColor('blue'), varColor('blue'));
  }

  // Keep body background color in sync with image frame background
  const activeColor = frameColors[frameIdx];
  if (activeColor) {
    document.body.style.backgroundColor = activeColor;
  }
}

function varColor(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
}

function setAmbientGlow(color1, color2) {
  ambientGlow1.style.backgroundColor = color1;
  ambientGlow2.style.backgroundColor = color2;
}

// Pricing table tab switching logic
window.switchPricingTab = function(tabId) {
  // Hide all panes
  document.querySelectorAll('.pricing-pane').forEach(pane => pane.classList.add('hidden'));
  // Deactivate all tab buttons
  document.querySelectorAll('.pricing-tab-btn').forEach(btn => {
    btn.classList.remove('bg-primary', 'text-white', 'border-primary', 'shadow-lg', 'shadow-primary/20');
    btn.classList.add('bg-white', 'dark:bg-slate-900', 'text-slate-600', 'dark:text-slate-400', 'border-slate-200', 'dark:border-slate-800');
  });

  // Show selected pane
  document.getElementById(`pane-${tabId}`).classList.remove('hidden');
  // Activate selected button
  const activeBtn = document.getElementById(`btn-tab-${tabId}`);
  if (activeBtn) {
    activeBtn.classList.remove('bg-white', 'dark:bg-slate-900', 'text-slate-600', 'dark:text-slate-400', 'border-slate-200', 'dark:border-slate-800');
    activeBtn.classList.add('bg-primary', 'text-white', 'border-primary', 'shadow-lg', 'shadow-primary/20');
  }
};

// ==========================================================================
// 8. Cost Calculator Sizing Engine
// ==========================================================================
function updateCalculatedCost() {
  const scale = document.getElementById('calc-scale').value;
  const system = document.getElementById('calc-system').value;
  const deliverable = document.getElementById('calc-deliverable').value;

  let boq = 0;
  let plan = 0;

  if (scale === 'special') {
    // Standalone plans and visits are plan-only in price list
    document.getElementById('calc-deliverable').disabled = true;
    
    if (system === 'template') {
      plan = 4000;
    } else if (system === 'visit') {
      plan = 3000;
    } else if (system === 'schematic-ff') {
      plan = 2000;
    } else if (system === 'schematic-alarm') {
      plan = 2000;
    } else {
      plan = 2000;
    }
  } else {
    document.getElementById('calc-deliverable').disabled = false;
    
    // Normal Low, High, Multistage scales
    if (system === 'both') {
      // Row 1, 2, 3 combos
      if (scale === 'low') {
        boq = 3000;
        plan = 4000;
      } else if (scale === 'high') {
        boq = 4000;
        plan = 5000;
      } else {
        boq = 5000;
        plan = 7000;
      }
    } else if (system === 'ff') {
      // Row 6, 7, 8 (FF Only)
      boq = 0;
      if (scale === 'low') plan = 2000;
      else if (scale === 'high') plan = 2500;
      else plan = 3500;
    } else if (system === 'alarm') {
      // Row 9, 10, 11 (Alarm Only)
      boq = 0;
      if (scale === 'low') plan = 2000;
      else if (scale === 'high') plan = 2500;
      else plan = 3500;
    } else if (system === 'schematic-ff' || system === 'schematic-alarm') {
      // Row 12, 13
      boq = 0;
      plan = 2000;
    } else if (system === 'template') {
      boq = 0;
      plan = 4000;
    } else if (system === 'visit') {
      boq = 0;
      plan = 3000;
    }
  }

  // Apply deliverable filter
  if (deliverable === 'plan') {
    boq = 0;
  } else if (deliverable === 'boq') {
    plan = 0;
  }

  const total = boq + plan;

  // Format currency
  document.getElementById('calc-boq-price').textContent = boq > 0 ? `₹${boq.toLocaleString('en-IN')}.00` : '—';
  document.getElementById('calc-plan-price').textContent = plan > 0 ? `₹${plan.toLocaleString('en-IN')}.00` : '—';
  
  // Smoothly animate total price count-up/down
  const totalDisplay = document.getElementById('calc-total-price');
  const oldVal = parseFloat(totalDisplay.getAttribute('data-value') || '0');
  totalDisplay.setAttribute('data-value', total);
  animateValue(totalDisplay, oldVal, total, 400);
}

// Helper to animate numbers
function animateValue(obj, start, end, duration) {
  if (start === end) {
    obj.textContent = `₹${end.toLocaleString('en-IN')}.00`;
    return;
  }
  let startTimestamp = null;
  const step = (timestamp) => {
    if (!startTimestamp) startTimestamp = timestamp;
    const progress = Math.min((timestamp - startTimestamp) / duration, 1);
    const easeProgress = progress * (2 - progress); // easeOutQuad
    const value = Math.floor(easeProgress * (end - start) + start);
    obj.textContent = `₹${value.toLocaleString('en-IN')}.00`;
    if (progress < 1) {
      window.requestAnimationFrame(step);
    } else {
      obj.textContent = `₹${end.toLocaleString('en-IN')}.00`;
    }
  };
  window.requestAnimationFrame(step);
}

// Attach listener hooks
const calcScale = document.getElementById('calc-scale');
const calcSystem = document.getElementById('calc-system');
const calcDeliverable = document.getElementById('calc-deliverable');

if (calcScale && calcSystem && calcDeliverable) {
  calcScale.addEventListener('change', () => {
    if (calcScale.value === 'special') {
      if (calcSystem.value === 'both' || calcSystem.value === 'ff' || calcSystem.value === 'alarm') {
        calcSystem.value = 'schematic-ff';
      }
    } else {
      if (calcSystem.value === 'template' || calcSystem.value === 'visit') {
        calcSystem.value = 'both';
      }
    }
    updateCalculatedCost();
  });

  calcSystem.addEventListener('change', () => {
    if (calcSystem.value === 'template' || calcSystem.value === 'visit' || calcSystem.value === 'schematic-ff' || calcSystem.value === 'schematic-alarm') {
      calcScale.value = 'special';
      calcDeliverable.value = 'plan';
    } else {
      if (calcScale.value === 'special') {
        calcScale.value = 'low';
      }
    }
    updateCalculatedCost();
  });

  calcDeliverable.addEventListener('change', updateCalculatedCost);

  // Initialize
  updateCalculatedCost();
}

// Request quote hook
const btnCalcRequest = document.getElementById('btn-calc-request');
if (btnCalcRequest) {
  btnCalcRequest.addEventListener('click', () => {
    const scaleText = calcScale.options[calcScale.selectedIndex].text;
    const systemText = calcSystem.options[calcSystem.selectedIndex].text;
    const deliverableText = calcDeliverable.options[calcDeliverable.selectedIndex].text;
    const totalVal = document.getElementById('calc-total-price').textContent;

    const msg = `Hi Asgar, I would like to request a quote for:\n- Project Scale: ${scaleText}\n- System Scope: ${systemText}\n- Deliverables: ${deliverableText}\n- Estimated Price: ${totalVal}\n\nPlease get back to me with the details.`;
    
    const textarea = document.getElementById('message-textarea');
    if (textarea) {
      textarea.value = msg;
    }

    const select = document.getElementById('project-type-select');
    if (select) {
      if (calcScale.value === 'low') select.value = 'Low Rise';
      else if (calcScale.value === 'high') select.value = 'Commercial';
      else if (calcScale.value === 'multi') select.value = 'Industrial';
    }

    // Smooth scroll to contact section
    const contactSec = document.getElementById('contact');
    if (contactSec) {
      contactSec.scrollIntoView({ behavior: 'smooth' });
    }
  });
}

// ==========================================================================
// 9. Scroll Reveal Animations (IntersectionObserver)
// ==========================================================================
const revealElements = document.querySelectorAll(
  '#services .text-center, #services .grid > div, #workflow .text-center, #workflow .grid > div, #calculator, #pricing .text-center, #pricing .pricing-pane, #pricing .pricing-tab-btn, #faq .text-center, #faq details, #contact'
);

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('reveal-active');
      observer.unobserve(entry.target);
    }
  });
}, {
  threshold: 0.1,
  rootMargin: '0px 0px -40px 0px'
});

revealElements.forEach(el => {
  el.classList.add('reveal-hidden');
  
  // Add staggered delay if it is inside a grid/flex layout
  const parentGrid = el.closest('.grid');
  if (parentGrid && el.tagName !== 'SPAN') {
    const children = Array.from(parentGrid.children);
    const childIndex = children.indexOf(el);
    if (childIndex !== -1) {
      el.style.transitionDelay = `${childIndex * 80}ms`;
    }
  }
  revealObserver.observe(el);
});

// Timeline line animation trigger
const workflowLine = document.getElementById('workflow-line');
if (workflowLine) {
  const lineObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        workflowLine.classList.remove('scale-x-0');
        workflowLine.classList.add('scale-x-100');
      }
    });
  }, { threshold: 0.1 });
  lineObserver.observe(document.getElementById('workflow'));
}

// ==========================================================================
// 10. Smooth Collapsible FAQ Animations
// ==========================================================================
document.querySelectorAll('#faq details').forEach(details => {
  const summary = details.querySelector('summary');
  
  // Wrap details content inside a container for transition measuring if it is not already
  let content = details.querySelector('.faq-content');
  if (!content) {
    // Find all child nodes except summary
    const wrapper = document.createElement('div');
    wrapper.className = 'faq-content overflow-hidden transition-all duration-350 ease-in-out opacity-0';
    wrapper.style.maxHeight = '0px';
    
    Array.from(details.childNodes).forEach(node => {
      if (node !== summary) {
        wrapper.appendChild(node);
      }
    });
    details.appendChild(wrapper);
    content = wrapper;
  }

  summary.addEventListener('click', (e) => {
    e.preventDefault();
    
    const isOpen = details.hasAttribute('open');
    
    if (isOpen) {
      // Slide up / Close
      content.style.maxHeight = `${content.scrollHeight}px`;
      content.style.opacity = '1';
      
      // Wait a frame
      requestAnimationFrame(() => {
        content.style.maxHeight = '0px';
        content.style.opacity = '0';
      });

      // Remove open attribute after transition ends
      setTimeout(() => {
        details.removeAttribute('open');
      }, 350);
    } else {
      // Slide down / Open
      details.setAttribute('open', '');
      
      // Wait a frame
      requestAnimationFrame(() => {
        content.style.maxHeight = `${content.scrollHeight}px`;
        content.style.opacity = '1';
      });
    }
  });
});

// ==========================================================================
// 11. Form Submission Handler (Web3Forms API Integration)
// ==========================================================================
const contactForm = document.getElementById('contact-form');
const submitBtn = document.getElementById('submit-btn');

if (contactForm && submitBtn) {
  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const accessKey = "90dc330b-af25-4725-8ec2-03e0573a62ee"; 
    
    if (!accessKey || accessKey.trim() === "" || accessKey === "YOUR_ACCESS_KEY_HERE") {
      alert("Backend Config Needed:\n\nPlease register your email at https://web3forms.com to obtain a free access key.");
      return;
    }

    submitBtn.disabled = true;
    const originalText = submitBtn.textContent;
    submitBtn.textContent = "Sending consultation request...";

    // Convert form fields to JSON payload
    const formData = new FormData(contactForm);
    const object = Object.fromEntries(formData);
    object.access_key = accessKey;

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(object)
      });

      const result = await response.json();

      if (response.status === 200 || result.success) {
        alert("Success! Your consultation request has been received and emailed to Asgar Shaikh.");
        contactForm.reset();
      } else {
        alert("Submission Error: " + (result.message || "Failed to submit. Please try again."));
      }
    } catch (err) {
      console.error("Submission error:", err);
      alert("Network Error: Could not reach the form submission server. Please check your connection.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });
}

// ==========================================================================
// 12. Mobile Navigation Menu Toggle Engine
// ==========================================================================
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');

if (mobileMenuBtn && mobileMenu) {
  mobileMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isShowing = mobileMenu.classList.contains('show-menu');
    if (isShowing) {
      closeMobileMenu();
    } else {
      openMobileMenu();
    }
  });

  // Close mobile menu when clicking any link inside it
  mobileMenu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      closeMobileMenu();
    });
  });

  // Close mobile menu when clicking outside of the navbar
  document.addEventListener('click', (e) => {
    if (!mobileMenu.contains(e.target) && !mobileMenuBtn.contains(e.target)) {
      closeMobileMenu();
    }
  });

  function openMobileMenu() {
    mobileMenu.classList.remove('hidden');
    // Force recalculation to trigger CSS transitions
    mobileMenu.offsetHeight;
    mobileMenu.classList.add('show-menu');
    mobileMenuBtn.innerHTML = '<span class="material-symbols-outlined text-2xl font-bold">close</span>';
  }

  function closeMobileMenu() {
    mobileMenu.classList.remove('show-menu');
    mobileMenuBtn.innerHTML = '<span class="material-symbols-outlined text-2xl font-bold">menu</span>';
    setTimeout(() => {
      if (!mobileMenu.classList.contains('show-menu')) {
        mobileMenu.classList.add('hidden');
      }
    }, 250); // Matches CSS transition duration
  }
}

// Initial kick-off (Start app immediately & load images in background)
startApp();
preloadImages();

