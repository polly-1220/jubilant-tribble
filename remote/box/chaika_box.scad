// Корпус пульта «Чайка» для 3D-друку (OpenSCAD).
// Два файли для друку вже готові: chaika_box_base.stl (дно) і chaika_box_lid.stl (кришка).
// Цей файл — щоб змінити розміри: відкрий у безкоштовній програмі OpenSCAD, поміняй числа нижче,
// натисни F6 (Render), потім File → Export → STL.
// part = "base" — дно, "lid" — кришка, "both" — обидві поруч.

part = "both";

// ---------- Розміри корпусу, мм ----------
W = 180;  D = 105;           // ширина і глибина
H_BASE = 36;  H_LID = 12;    // висота дна і кришки
R = 10;                      // радіус кутів
WALL = 2.5;  FLOOR = 2.5;  TOP = 2.5;
TOL = 0.2;                   // зазор бортика (кришка тримається на защіпках, без гвинтів)

// ---------- Без гвинтів: защіпки і шпильки ----------
PIN_D = 2.2;  PIN_H = 3;                 // шпильки, на які надягаються плати
SNAP_D = 1.6;  SNAP_GROOVE_D = 2;  SNAP_Z = 3;   // виступ на бортику / жолобок у стінці, 3 мм нижче краю
SNAP_LONG = 30;  SNAP_SHORT = 20;        // довжина защіпок
NOTCH_W = 14;  NOTCH_H = 2;  NOTCH_X = 45;       // виріз для пальця, щоб відкрити кришку

// ---------- Джойстики (під кришкою) ----------
JOY_X = 55;  JOY_Y = 0.5;    // центри: ±55 мм від середини
JOY_HOLE = 28;               // отвір для стіка
JOY_SX = 26.5;  JOY_SY = 20.5;   // відстань між отворами плати джойстика (поміряй свою!)
JOY_POST_D = 5;  JOY_DEPTH = 10;   // плата на 10 мм нижче верху кришки

// ---------- ESP32 №1 (на дні) ----------
ESP_SX = 23;  ESP_SY = 47;   // відстань між отворами плати (поміряй свою!)
ESP_POST_D = 5;  ESP_POST_H = 5;
USB_W = 13;  USB_H = 8;  USB_Z = 11;   // проріз для кабелю в задній стінці

// ---------- Інше ----------
ANT_D = 6.5;  ANT_X = 65;  ANT_Z = 24;   // отвір для антени SMA (задня стінка, справа)
SW_D = 6.5;  SW_IN = 20;                 // тумблери ARM і режим
LIP_T = 1.5;  LIP_H = 6;                 // бортик кришки (заходить у дно)
LABEL = "ЧАЙКА";                         // напис на кришці ("" — без напису)

$fn = 64;

module rrect(w, d, r, h) {
  linear_extrude(h) offset(r = r) square([w - 2 * r, d - 2 * r], center = true);
}
// Чотири защіпки по центру стінок: d — діаметр, inset — від зовнішнього краю, z — висота осі
module snaps(d, inset, z) {
  for (sy = [-1, 1]) translate([0, sy * (D / 2 - inset), z]) rotate([0, 90, 0]) cylinder(d = d, h = SNAP_LONG, center = true, $fn = 32);
  for (sx = [-1, 1]) translate([sx * (W / 2 - inset), 0, z]) rotate([90, 0, 0]) cylinder(d = d, h = SNAP_SHORT, center = true, $fn = 32);
}

module base() {
  difference() {
    union() {
      difference() {
        rrect(W, D, R, H_BASE);
        translate([0, 0, FLOOR]) rrect(W - 2 * WALL, D - 2 * WALL, R - WALL, H_BASE);
      }
      for (sx = [-1, 1], sy = [-1, 1]) translate([sx * ESP_SX / 2, sy * ESP_SY / 2, FLOOR]) {
        cylinder(d = ESP_POST_D, h = ESP_POST_H);
        translate([0, 0, ESP_POST_H]) cylinder(d = PIN_D, h = PIN_H);   // шпилька
      }
      // бортики відсіку акумулятора 70 x 25 мм (спереду)
      by0 = -D / 2 + WALL + 2;
      translate([-37, by0 + 25, FLOOR]) cube([74, 2, 8]);
      translate([-37, by0, FLOOR]) cube([2, 25, 8]);
      translate([35, by0, FLOOR]) cube([2, 25, 8]);
    }
    snaps(SNAP_GROOVE_D, WALL, H_BASE - SNAP_Z);                       // жолобки для защіпок
    translate([NOTCH_X, -D / 2, H_BASE]) cube([NOTCH_W, WALL * 3, NOTCH_H * 2], center = true);   // виріз для пальця
    translate([0, D / 2 - WALL / 2, USB_Z]) cube([USB_W, WALL * 3, USB_H], center = true);
    translate([ANT_X, D / 2 + 1, ANT_Z]) rotate([90, 0, 0]) cylinder(d = ANT_D, h = WALL * 3);
    for (i = [0 : 4]) translate([-8 + i * 4, -36, 0]) cube([2, 15, FLOOR * 3], center = true);
  }
}

// Кришка моделюється верхом донизу (так її й друкувати): верх на z = 0
module lid() {
  li_w = W - 2 * WALL - 2 * TOL;  li_d = D - 2 * WALL - 2 * TOL;
  difference() {
    union() {
      difference() {
        rrect(W, D, R, H_LID);
        translate([0, 0, TOP]) rrect(W - 2 * WALL, D - 2 * WALL, R - WALL, H_LID);
      }
      translate([0, 0, H_LID]) difference() {
        rrect(li_w, li_d, R - WALL - TOL, LIP_H);
        translate([0, 0, -1]) rrect(li_w - 2 * LIP_T, li_d - 2 * LIP_T, R - WALL - TOL - LIP_T, LIP_H + 2);
      }
      snaps(SNAP_D, WALL + TOL, H_LID + SNAP_Z);                        // виступи-защіпки
      for (sx = [-1, 1], px = [-1, 1], py = [-1, 1])
        translate([sx * JOY_X + px * JOY_SX / 2, JOY_Y + py * JOY_SY / 2, TOP]) {
          cylinder(d = JOY_POST_D, h = JOY_DEPTH - TOP);
          translate([0, 0, JOY_DEPTH - TOP]) cylinder(d = PIN_D, h = PIN_H);   // шпилька
        }
    }
    for (sx = [-1, 1]) {
      translate([sx * JOY_X, JOY_Y, -1]) cylinder(d = JOY_HOLE, h = TOP * 3);
      translate([sx * (W / 2 - SW_IN), -D / 2 + SW_IN, -1]) cylinder(d = SW_D, h = TOP * 3);
    }
    // напис на зовнішньому боці кришки (дзеркально, бо кришка лежить верхом донизу)
    if (LABEL != "") translate([0, -D / 2 + 22, -0.01]) mirror([1, 0, 0])
      linear_extrude(1) text(LABEL, size = 10, halign = "center", valign = "center", font = "Arial:style=Bold");
  }
}

if (part == "base") base();
else if (part == "lid") lid();
else { translate([0, -D / 2 - 5, 0]) base(); translate([0, D / 2 + 5, 0]) lid(); }
