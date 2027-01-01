/** 放手時向下速度超過此值（px/s）視為快滑，直接結束瞇牌。 */
export const FLING_SPEED_PX_PER_SEC = 1200;

/** 快滑至少要先向下移動這麼多像素，避免輕點誤觸。 */
export const FLING_MIN_DOWN_PX = 36;

/** 只用放手前這段時間內的位移計算速度。 */
export const FLING_SAMPLE_MS = 80;
