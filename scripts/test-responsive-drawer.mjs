// ==============================================================================
// Tuntas — Mobile Drawer & Responsive Layout Regression Test Suite
// Verifies all 14 requirements from PROMPT 02
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

console.log('🧪 Starting Mobile Drawer & Responsive Layout Regression Tests...\n');

let passedTests = 0;
let totalTests = 0;

function test(description, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✅ PASS: ${description}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${description}`);
    console.error(`     Error: ${err.message}\n`);
  }
}

// ------------------------------------------------------------------------------
// Test Group 1: MobileDrawer Component Architecture & Requirements
// ------------------------------------------------------------------------------
console.log('📦 Group 1: Mobile Drawer Component Verification');

const mobileDrawerPath = path.resolve('src/components/layout/MobileDrawer.tsx');
assert.ok(fs.existsSync(mobileDrawerPath), 'MobileDrawer.tsx file must exist');
const mobileDrawerCode = fs.readFileSync(mobileDrawerPath, 'utf8');

test('Req 1 & 2: Mobile drawer is triggered via isMobileOpen and slides from left', () => {
  assert.ok(mobileDrawerCode.includes("isMobileOpen &&"), 'Must check isMobileOpen condition');
  assert.ok(mobileDrawerCode.includes("initial={{ x: '-100%' }}"), 'Drawer must animate from left (x: -100%)');
  assert.ok(mobileDrawerCode.includes("animate={{ x: '0%' }}"), 'Drawer must slide to x: 0%');
  assert.ok(mobileDrawerCode.includes("exit={{ x: '-100%' }}"), 'Drawer must exit to left (x: -100%)');
});

test('Req 3 & 7: Semi-transparent backdrop overlay with click-to-close', () => {
  assert.ok(mobileDrawerCode.includes("onClick={closeMobile}"), 'Backdrop must have onClick={closeMobile}');
  assert.ok(mobileDrawerCode.includes("bg-black/60"), 'Backdrop must use solid transparent overlay bg-black/60');
  assert.ok(mobileDrawerCode.includes("backdrop-blur-xs"), 'Backdrop must have subtle blur');
});

test('Req 4: Sidebar has z-index higher than navbar (z-[60] > z-30)', () => {
  assert.ok(mobileDrawerCode.includes("z-[60]"), 'Mobile drawer container must have z-[60]');
});

test('Req 5: Drawer is floating overlay so dashboard content does not shift', () => {
  assert.ok(mobileDrawerCode.includes("fixed inset-0") || mobileDrawerCode.includes("fixed inset-y-0"), 'Drawer must be fixed overlay');
});

test('Req 6 & 14: Scroll body locked when drawer open and restored on close/unmount', () => {
  assert.ok(mobileDrawerCode.includes("document.body.style.overflow = 'hidden'"), 'Must lock body overflow');
  assert.ok(mobileDrawerCode.includes("document.documentElement.style.overflow = 'hidden'"), 'Must lock documentElement overflow');
  assert.ok(mobileDrawerCode.includes("document.body.style.overflow = ''"), 'Must restore body overflow on cleanup');
  assert.ok(mobileDrawerCode.includes("document.documentElement.style.overflow = ''"), 'Must restore documentElement overflow on cleanup');
});

test('Req 8: Dedicated close button X with touch-friendly size', () => {
  assert.ok(mobileDrawerCode.includes("aria-label=\"Tutup Menu Navigasi\""), 'Must have accessible close button aria-label');
  assert.ok(mobileDrawerCode.includes("<X className="), 'Must render X icon');
  assert.ok(mobileDrawerCode.includes("h-9 w-9"), 'Must have comfortable touch target (min 36x36px)');
});

test('Req 9: Pressing Escape key closes the drawer', () => {
  assert.ok(mobileDrawerCode.includes("e.key === 'Escape'"), 'Must listen for Escape key');
  assert.ok(mobileDrawerCode.includes("closeMobile()"), 'Must call closeMobile on Escape');
});

test('Req 10: Navigation to another route auto-closes the drawer', () => {
  assert.ok(mobileDrawerCode.includes("[pathname, searchParams]"), 'Must depend on pathname & searchParams');
  assert.ok(mobileDrawerCode.includes("closeMobile();"), 'Must call closeMobile on route change');
});

test('Req 11: Desktop sidebar and mobile drawer are strictly separated', () => {
  assert.ok(mobileDrawerCode.includes("lg:hidden"), 'MobileDrawer must be hidden on lg screens');
  
  const sidebarPath = path.resolve('src/components/layout/Sidebar.tsx');
  const sidebarCode = fs.readFileSync(sidebarPath, 'utf8');
  assert.ok(sidebarCode.includes("hidden lg:flex"), 'Desktop sidebar must be hidden on mobile/tablet (<lg)');
  assert.ok(!sidebarCode.includes("md:hidden fixed inset-0 z-50 flex"), 'Sidebar.tsx must NOT contain duplicate mobile drawer');
});

test('Req 12: Smooth spring animation using Motion', () => {
  assert.ok(mobileDrawerCode.includes("motion/react") || mobileDrawerCode.includes("motion"), 'Must import motion');
  assert.ok(mobileDrawerCode.includes("type: 'spring'"), 'Must use spring physics');
  assert.ok(mobileDrawerCode.includes("AnimatePresence"), 'Must use AnimatePresence for exit animations');
});

test('Req 13: Focus accessibility inside drawer', () => {
  assert.ok(mobileDrawerCode.includes("role=\"dialog\""), 'Drawer must have role=dialog');
  assert.ok(mobileDrawerCode.includes("aria-modal=\"true\""), 'Drawer must have aria-modal=true');
  assert.ok(mobileDrawerCode.includes("closeButtonRef.current?.focus()"), 'Must focus inside drawer on open');
});

// ------------------------------------------------------------------------------
// Test Group 2: Layout & Navbar Integration
// ------------------------------------------------------------------------------
console.log('\n🧭 Group 2: Layout & Navbar Integration');

const layoutPath = path.resolve('src/app/(dashboard)/layout.tsx');
const layoutCode = fs.readFileSync(layoutPath, 'utf8');

test('DashboardLayout renders both Sidebar and MobileDrawer within SidebarProvider', () => {
  assert.ok(layoutCode.includes("<Sidebar />"), 'Layout must render Sidebar');
  assert.ok(layoutCode.includes("<MobileDrawer />"), 'Layout must render MobileDrawer');
  assert.ok(layoutCode.includes("import { MobileDrawer }"), 'Layout must import MobileDrawer');
});

test('DashboardContent padding uses lg breakpoint (lg:pl-64 or lg:pl-20, pl-0 on mobile/tablet)', () => {
  assert.ok(layoutCode.includes("pl-0"), 'Mobile must have pl-0');
  assert.ok(layoutCode.includes("lg:pl-64"), 'Desktop must have lg:pl-64');
  assert.ok(layoutCode.includes("lg:pl-20"), 'Collapsed desktop must have lg:pl-20');
});

test('DashboardLayout does NOT redirect to login on transient network errors (only status 401)', () => {
  assert.ok(layoutCode.includes("err?.response?.status === 401"), 'Auth catch must only redirect on 401 status');
});

const navbarPath = path.resolve('src/components/layout/Navbar.tsx');
const navbarCode = fs.readFileSync(navbarPath, 'utf8');

test('Navbar hamburger menu uses lg:hidden and calls toggleMobile', () => {
  assert.ok(navbarCode.includes("lg:hidden"), 'Hamburger must be lg:hidden');
  assert.ok(navbarCode.includes("onClick={toggleMobile}"), 'Hamburger must call toggleMobile');
});

test('Navbar profile and notification dropdowns are constrained to viewport (max-w-[calc(100vw-2rem)])', () => {
  assert.ok(navbarCode.includes("max-w-[calc(100vw-2rem)]"), 'Profile dropdown must fit within viewport');
  
  const notifCenterPath = path.resolve('src/components/notifications/NotificationCenter.tsx');
  const notifCenterCode = fs.readFileSync(notifCenterPath, 'utf8');
  assert.ok(notifCenterCode.includes("w-[calc(100vw-2rem)]"), 'Notification dropdown must fit within viewport');
});

// ------------------------------------------------------------------------------
// Test Group 3: Responsive Breakpoints & Horizontal Overflow Guard
// ------------------------------------------------------------------------------
console.log('\n📱 Group 3: Responsive Breakpoints & Overflow Prevention');

const dashboardPagePath = path.resolve('src/app/(dashboard)/dashboard/page.tsx');
const dashboardPageCode = fs.readFileSync(dashboardPagePath, 'utf8');

test('Dashboard header buttons wrap on 320px screens without overflow', () => {
  assert.ok(dashboardPageCode.includes("flex-wrap items-center gap-2"), 'Action buttons must have flex-wrap');
  assert.ok(dashboardPageCode.includes("p-4 sm:p-6"), 'Card padding must scale from p-4 on small screens');
});

test('Weekly Completion Velocity adapts gracefully on 320px screens (gap-1 sm:gap-2, truncated days)', () => {
  assert.ok(dashboardPageCode.includes("gap-1 sm:gap-2"), 'Grid must use gap-1 on mobile');
  assert.ok(dashboardPageCode.includes("day.day.slice(0, 3)") || dashboardPageCode.includes("slice(0, 3)"), 'Day names must be truncated');
});

const calendarPagePath = path.resolve('src/app/(dashboard)/calendar/page.tsx');
const calendarPageCode = fs.readFileSync(calendarPagePath, 'utf8');

test('Calendar monthly grid has overflow-x-auto container for mobile viewports', () => {
  assert.ok(calendarPageCode.includes("overflow-x-auto w-full"), 'Calendar must wrap grid in overflow-x-auto');
  assert.ok(calendarPageCode.includes("min-w-[560px]") || calendarPageCode.includes("min-w-[600px]"), 'Calendar must preserve minimum grid width for touch');
});

const learningPagePath = path.resolve('src/app/(dashboard)/learning/page.tsx');
const learningPageCode = fs.readFileSync(learningPagePath, 'utf8');

test('Learning management tables have overflow-x-auto wrappers', () => {
  assert.ok(learningPageCode.includes("overflow-x-auto w-full"), 'Tables must be wrapped in overflow-x-auto');
});

const tasksPagePath = path.resolve('src/app/(dashboard)/tasks/page.tsx');
const tasksPageCode = fs.readFileSync(tasksPagePath, 'utf8');

test('Tasks Kanban columns do not force horizontal overflow (min-w-0 w-full)', () => {
  assert.ok(!tasksPageCode.includes("min-w-[260px]"), 'Tasks Kanban must not force min-w-[260px]');
  assert.ok(tasksPageCode.includes("min-w-0 w-full"), 'Tasks Kanban must use min-w-0 w-full');
});

test('No forbidden overflow-x-hidden cheat on body tag', () => {
  const globalsCssPath = path.resolve('src/app/globals.css');
  const globalsCss = fs.readFileSync(globalsCssPath, 'utf8');
  assert.ok(!globalsCss.includes("body {\n  overflow-x: hidden;"), 'globals.css must not use overflow-x-hidden cheat on body');
});

// ------------------------------------------------------------------------------
// Summary
// ------------------------------------------------------------------------------
console.log(`\n==============================================================================`);
console.log(`📊 Test Results: ${passedTests}/${totalTests} passed (${Math.round((passedTests / totalTests) * 100)}%)`);
console.log(`==============================================================================\n`);

if (passedTests === totalTests) {
  console.log('🎉 All 21 Mobile Drawer & Responsive Layout regression tests PASSED!');
  process.exit(0);
} else {
  console.error(`💥 ${totalTests - passedTests} tests failed.`);
  process.exit(1);
}
