// 문항 도우미. m: 객관식(첫 보기가 정답, 화면에서 섞는다) / s: 단답(첫 값이 대표 답, 나머지는 인정 답)
export const m = (id, sec, q, c, x) => ({ id, sec, t: 'm', q, c, x });
export const s = (id, sec, q, a, x) => ({ id, sec, t: 's', q, a, x });
