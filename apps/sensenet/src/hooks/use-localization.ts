import { useContext } from 'react'
import { LocalizationContext } from '../context/LocalizationContext'

export const useLocalization = () => {
  return useContext(LocalizationContext).values
}
