/** A blot of paint with drops flying off it, behind a pet just hatched. Flat, as Rays.jsx is. */
export function Splat({ size, color }) {
  return (
    <svg viewBox="-50 -50 100 100" className="pp-pop-in absolute" style={{ left: '50%', top: '50%', width: size, height: size, marginLeft: `calc(${size} / -2)`, marginTop: `calc(${size} / -2)`, fill: color }}>
      <path d="M-4-35c8-5 17-1 19 6 9-5 19 1 18 11 8 4 10 14 4 20 5 9-1 19-11 19-2 10-13 14-21 8-6 7-18 6-22-3-10 3-19-5-17-15-8-5-9-16-1-21-3-10 5-19 15-17 2-6 9-10 16-8z" />
      <circle cx="-3" cy="-43" r="3.6" />
      <circle cx="33" cy="-32" r="4.6" />
      <circle cx="44" cy="6" r="3" />
      <circle cx="31" cy="35" r="3.8" />
      <circle cx="-6" cy="42" r="3" />
      <circle cx="-35" cy="30" r="4.2" />
      <circle cx="-44" cy="-4" r="3" />
      <circle cx="-34" cy="-30" r="4" />
    </svg>
  )
}

export default Splat
