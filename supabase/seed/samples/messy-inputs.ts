export const SAMPLE_WHATSAPP_CATALOG = `Vidarbha Mill Stores stock update 17/12:
1. SKF 6204 2RS bearing - 14 nos - Rs 240 each
2. 6204 zz brg (FAG) - 6 pcs - 210/-
3. Fenner A42 vee belt - 5 nos - rate 320
4. M12 prox sensor pnp no (Omron type) - 3 pcs - price confirm on call
5. 5/2 solenoid valve 24v dc 1/4 bsp - 2 nos - 1450`;

export const SAMPLE_CSV_CATALOG = `part_description,qty,brand,price_inr,location_bin
"6205 2RS ball brg",8,SKF,310,Rack A2
"6306-2RSH bearing",4,SKF,590,Rack A4
"V belt B54 Fenner",7,Fenner,410,Rack C1
"Oil seal 35x52x8 double lip",12,,145,Bin D3
"Contactor 25A 240V AC coil",3,L&T,,Panel Box 1`;

export const SAMPLE_REGISTER_TRANSCRIPTION_HINT = [
  "6204 2RS brg | SKF | 12 nos | 245/-",
  "6204 ZZ | NBC | 5 pcs | 190/-",
  "A42 Vee Belt | Fenner | 4 nos | 310/-",
  "Prox Sensor M12 PNP | Omron | 2 nos | ?",
  "Oil seal 25x42x7 | - | 9 pcs | 110/-",
  "5/2 Solenoid 24VDC | Festo | 1 no | 1650/-",
];

export const SAMPLE_BUYER_PRESETS = [
  "6204 bearing, qty 2, Hingna MIDC, line down",
  "M12 proximity sensor PNP NO qty 1, Butibori MIDC, conveyor stopped",
  "Vee belt A42 qty 3, Kalmeshwar, urgent",
  "5/2 solenoid valve 24V DC qty 1, Hingna MIDC, line down",
] as const;
