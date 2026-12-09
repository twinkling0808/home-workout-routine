import type { Exercise, Routine } from './types'
export const movements: Record<string, string> = {
  stepjack: '스텝잭', kickback: '트라이셉스 킥백', wyraise: 'W–Y 암 레이즈',
  crosscrunch: '스탠딩 크로스 크런치', goodmorning: '맨몸 굿모닝', wallsit: '월 싯',
  squat: '스쿼트', kneeup: '니업', lunge: '런지', armcircle: '암 서클', sidestep: '사이드 스텝',
}
export const instructions: Record<string, string> = {
  stepjack: '한 발씩 좌우로 내디디며 두 팔을 머리 위로 올리세요.',
  kickback: '상체를 기울이고 팔꿈치를 몸 옆에 고정한 채 팔을 뒤로 펴세요.',
  wyraise: '팔꿈치를 구부려 W자를 만든 뒤 두 팔을 위로 뻗어 Y자를 만드세요.',
  crosscrunch: '양손을 머리 뒤에 가볍게 두고, 몸통을 돌려 반대쪽 무릎을 들어 올리세요.',
  goodmorning: '두 손을 가슴 앞에 교차하고, 엉덩이를 뒤로 보내며 상체를 숙이세요.',
  wallsit: '등을 벽에 기대고 무릎을 굽힌 자세에서 편안하게 호흡하며 유지하세요.',
  squat: '발을 어깨너비로 벌리고 엉덩이를 뒤로 보내며 앉았다 일어나세요.',
  kneeup: '상체를 세운 채 무릎을 번갈아 들어 올리세요.',
  lunge: '한 발을 내딛고 양쪽 무릎을 굽혔다가 일어서세요.',
  armcircle: '어깨에 힘을 빼고 양팔로 부드러운 원을 그리세요.',
  sidestep: '무릎을 가볍게 굽힌 채 한 발씩 옆으로 이동하세요.',
}
export const mediaPath = (kind: string, ext: 'mp4' | 'webm' | 'jpg' | 'thumb') =>
  `${import.meta.env.BASE_URL}media/movements/${kind}${ext === 'thumb' ? '-thumb.png' : `.${ext}`}`
export const isHold = (exercise: Exercise) => exercise.animation === 'wallsit'
export const coverKind = (r: Routine) => (r.category === '전신' && r.exercises.find(e => e.animation === 'squat')?.animation)
  || r.exercises[0]?.animation || 'stepjack'
export const targetText = (e: Exercise) => isHold(e) ? `${e.duration}초 유지` : `${e.reps}회`
const originalCues = [
  '스텝잭, 좌우 삼십 회 시작합니다.', '트라이셉스 킥백, 열다섯 회 시작합니다.',
  '더블유 와이 암 레이즈, 열다섯 회 시작합니다.', '스탠딩 크로스 크런치, 좌우 스무 회 시작합니다.',
  '맨몸 굿모닝, 열두 회 시작합니다.', '월 싯, 이십 초 동안 자세를 유지하세요.',
]
export const automaticCue = (e: Exercise) => isHold(e)
  ? `${e.name}, ${e.duration}초 동안 자세를 유지하세요.` : `${e.name}, ${e.reps}회 시작합니다.`
export const isAutomaticCue = (e: Exercise) => !e.cue.trim() || e.cue === automaticCue(e) ||
  originalCues.includes(e.cue) || e.cue === `${e.name}, 좌우 ${e.reps}회 시작합니다.`
