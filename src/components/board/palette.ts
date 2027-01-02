export const PIECE_STYLE = {
  black: { light: '#595c60', face: '#393b40', edge: '#292b30', rim: '#15171b' },
  gold: { light: '#ffe780', face: '#ffbf12', edge: '#d68804', rim: '#744009' },
  queen: { light: '#ff9a8a', face: '#e03a2b', edge: '#a82318', rim: '#5a0f09' },
} as const

export const pieceStyle = (dark: boolean | null) => (dark === null ? PIECE_STYLE.queen : dark ? PIECE_STYLE.black : PIECE_STYLE.gold)

export const STRIKER_FILL = '#ffdb44'
export const INK = '#09221fd9'
