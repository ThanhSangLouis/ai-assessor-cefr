// The bounds of the payment-result art, measured on the design (PR01-PR15): where the
// title, the card and each illustration sit for each state, viewport and theme. Values
// are [left, top, width, height] in CSS pixels at the reference size. Generated from the
// former static/billing_layout.js and kept as data: the page places art, it decides nothing.
export type Box = readonly [number, number, number, number];

export interface ResultBox {
  title: Box;
  card: Box;
  gain?: Box;
  support?: Box;
}

export interface ArtBox {
  character: Box;
  badge: Box;
}

/** A table keyed by viewport and theme ("desktop-light"…), then by the result's state. */
type Table<T> = Record<string, Record<string, T>>;

export const resultLayouts: Table<ResultBox> = {
  "desktop-light": {
    paid: { title: [510, 64, 300, 135], card: [376, 206, 759, 329], gain: [821, 77, 295, 117], support: [82, 546, 1028, 175] },
    pending: { title: [575, 286, 460, 158], card: [490, 455, 635, 230] },
    cancelled: { title: [591, 169, 412, 194], card: [502, 362, 591, 335] },
    failed: { title: [553, 223, 514, 147], card: [489, 382, 637, 315] },
    expired: { title: [570, 233, 458, 163], card: [489, 405, 636, 301] },
    left: { title: [529, 297, 575, 67], card: [486, 392, 642, 310] },
    unconfirmed: { title: [559, 264, 517, 173], card: [489, 457, 637, 229] },
    invalid: { title: [545, 233, 550, 114], card: [487, 383, 638, 317] },
    amount: { title: [545, 233, 550, 114], card: [487, 383, 638, 317] },
  },
  "desktop-dark": {
    paid: { title: [510, 64, 300, 135], card: [376, 206, 759, 329], gain: [821, 77, 295, 117], support: [82, 546, 1028, 175] },
    pending: { title: [575, 286, 460, 158], card: [490, 455, 635, 230] },
    cancelled: { title: [611, 165, 400, 195], card: [502, 362, 591, 335] },
    failed: { title: [553, 223, 514, 147], card: [489, 382, 637, 315] },
    expired: { title: [570, 233, 458, 163], card: [489, 405, 636, 301] },
    left: { title: [528, 295, 577, 78], card: [486, 392, 642, 310] },
    unconfirmed: { title: [559, 264, 517, 173], card: [489, 457, 637, 229] },
    invalid: { title: [545, 233, 550, 114], card: [487, 383, 638, 317] },
    amount: { title: [545, 233, 550, 114], card: [487, 383, 638, 317] },
  },
  "mobile-light": {
    paid: { title: [22, 113, 194, 84], card: [8, 270, 374, 276], gain: [14, 195, 190, 64], support: [8, 557, 374, 133] },
    pending: { title: [17, 184, 207, 86], card: [8, 318, 374, 242] },
    cancelled: { title: [16, 152, 167, 98], card: [10, 394, 370, 301] },
    failed: { title: [17, 128, 170, 116], card: [9, 301, 372, 311] },
    expired: { title: [13, 179, 173, 92], card: [9, 418, 372, 254] },
    left: { title: [17, 187, 160, 104], card: [9, 298, 372, 273] },
    unconfirmed: { title: [15, 206, 208, 86], card: [10, 438, 370, 194] },
    invalid: { title: [16, 135, 168, 112], card: [9, 298, 372, 340] },
    amount: { title: [16, 135, 168, 112], card: [9, 298, 372, 340] },
  },
  "mobile-dark": {
    paid: { title: [22, 113, 194, 84], card: [8, 270, 374, 276], gain: [14, 195, 190, 64], support: [8, 557, 374, 133] },
    pending: { title: [14, 183, 210, 87], card: [8, 318, 374, 242] },
    cancelled: { title: [20, 175, 175, 94], card: [8, 354, 374, 261] },
    failed: { title: [19, 145, 169, 113], card: [9, 298, 372, 340] },
    expired: { title: [15, 189, 172, 88], card: [9, 358, 372, 236] },
    left: { title: [17, 193, 161, 102], card: [9, 299, 372, 271] },
    unconfirmed: { title: [14, 217, 209, 87], card: [9, 375, 372, 195] },
    invalid: { title: [16, 135, 168, 112], card: [9, 298, 372, 340] },
    amount: { title: [16, 135, 168, 112], card: [9, 298, 372, 340] },
  },
};

export const illustrationLayouts: Table<ArtBox> = {
  "desktop-light": {
    paid: { character: [0, 63, 376, 467], badge: [364, 24, 150, 172] },
    pending: { character: [0, 137, 500, 543], badge: [615, 29, 355, 266] },
    cancelled: { character: [0, 114, 502, 612], badge: [635, 22, 308, 158] },
    failed: { character: [0, 142, 492, 542], badge: [624, 24, 342, 210] },
    expired: { character: [0, 101, 503, 617], badge: [598, 16, 362, 227] },
    left: { character: [0, 143, 499, 537], badge: [611, 30, 348, 264] },
    unconfirmed: { character: [0, 127, 504, 597], badge: [610, 15, 365, 259] },
    invalid: { character: [0, 141, 501, 539], badge: [633, 22, 338, 210] },
    amount: { character: [0, 141, 501, 539], badge: [633, 22, 338, 210] },
  },
  "desktop-dark": {
    paid: { character: [0, 63, 376, 467], badge: [364, 24, 150, 172] },
    pending: { character: [0, 137, 500, 543], badge: [615, 29, 355, 266] },
    cancelled: { character: [0, 114, 502, 612], badge: [635, 22, 308, 158] },
    failed: { character: [0, 142, 492, 542], badge: [624, 24, 342, 210] },
    expired: { character: [0, 101, 503, 617], badge: [598, 16, 362, 227] },
    left: { character: [0, 143, 499, 537], badge: [611, 30, 348, 264] },
    unconfirmed: { character: [0, 127, 504, 597], badge: [610, 15, 365, 259] },
    invalid: { character: [0, 141, 501, 539], badge: [633, 22, 338, 210] },
    amount: { character: [0, 141, 501, 539], badge: [633, 22, 338, 210] },
  },
  "mobile-light": {
    paid: { character: [201, 31, 189, 204], badge: [39, 43, 129, 77] },
    pending: { character: [181, 69, 209, 223], badge: [40, 55, 151, 130] },
    cancelled: { character: [137, 101, 253, 293], badge: [32, 70, 169, 91] },
    failed: { character: [170, 61, 220, 282], badge: [29, 54, 123, 91] },
    expired: { character: [102, 117, 288, 295], badge: [10, 53, 213, 127] },
    left: { character: [173, 74, 217, 223], badge: [40, 56, 132, 133] },
    unconfirmed: { character: [147, 174, 243, 258], badge: [27, 62, 172, 150] },
    invalid: { character: [167, 61, 223, 276], badge: [24, 62, 136, 84] },
    amount: { character: [167, 61, 223, 276], badge: [24, 62, 136, 84] },
  },
  "mobile-dark": {
    paid: { character: [200, 34, 190, 198], badge: [39, 44, 129, 74] },
    pending: { character: [172, 55, 218, 246], badge: [40, 48, 154, 139] },
    cancelled: { character: [183, 87, 207, 236], badge: [24, 80, 170, 101] },
    failed: { character: [176, 48, 214, 251], badge: [33, 66, 130, 89] },
    expired: { character: [185, 113, 205, 237], badge: [17, 79, 178, 112] },
    left: { character: [170, 69, 220, 231], badge: [40, 53, 132, 136] },
    unconfirmed: { character: [193, 114, 197, 244], badge: [18, 72, 170, 138] },
    invalid: { character: [172, 54, 218, 244], badge: [25, 64, 138, 87] },
    amount: { character: [172, 54, 218, 244], badge: [25, 64, 138, 87] },
  },
};
