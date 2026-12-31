import { Matrix4, Quaternion, Vector3 } from 'three'

/** From the shoulder to the hand (m), and how big a scythe is. */
const ARM = 0.8
const SIZE = 1.06

const _m = new Matrix4()
const _q = new Quaternion()
const _q2 = new Quaternion()
const _p = new Vector3()
const _s = new Vector3(1, 1, 1)
const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)

/** Where `avatar`'s right hand holds its scythe, into `out`: the same turns the arm makes in the shader. */
export function handOf(avatar, out) {
  const [, arm] = avatar.limbs
  avatar.body.updateWorldMatrix(true, false)
  _q.setFromAxisAngle(Z, arm.y).multiply(_q2.setFromAxisAngle(X, arm.x))
  out.copy(avatar.body.matrixWorld).multiply(_m.compose(avatar.shoulder, _q, _s.setScalar(1)))
  _q.setFromAxisAngle(X, avatar.grip).multiply(_q2.setFromAxisAngle(Y, avatar.twist))
  return out.multiply(_m.compose(_p.set(0, -ARM, 0.05), _q, _s.setScalar(SIZE)))
}
