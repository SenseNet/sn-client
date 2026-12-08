import React, { memo, ReactNode } from 'react'
import { Authenticating } from './authenticating'

export type AuthRoutesProps = {
  isCallback: boolean
  children: ReactNode
}

const AuthRoutesComponent = ({ children, isCallback }: AuthRoutesProps) =>
  isCallback ? <Authenticating /> : <>{children}</>

export const AuthRoutes = memo(AuthRoutesComponent)
