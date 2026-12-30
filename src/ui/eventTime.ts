import type Phaser from 'phaser';

/** 用觸控事件本身的時間，畫面掉格時速度與按住多久才不會算錯。 */
export function eventTime(pointer: Phaser.Input.Pointer): number {
  return pointer.event?.timeStamp ?? performance.now();
}
