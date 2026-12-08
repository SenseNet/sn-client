import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@material-ui/core'
import React from 'react'
import { useLocalization } from '../../hooks/use-localization'

export const SignInUnavailableDialog = ({
  source,
  onClose,
  onRetry,
}: {
  source: 'repository' | 'identityProvider'
  onClose: () => void
  onRetry?: () => void
}) => {
  const localization = useLocalization().login
  return (
    <Dialog
      open={true}
      onClose={onClose}
      aria-labelledby="sign-in-unavailable-title"
      aria-describedby="sign-in-unavailable-description"
      fullWidth={true}
      maxWidth="xs">
      <DialogTitle id="sign-in-unavailable-title">{localization.signInUnavailable}</DialogTitle>
      <DialogContent>
        <DialogContentText id="sign-in-unavailable-description">
          {source === 'repository' ? localization.repositoryConnectionFailed : localization.identityProviderUnavailable}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{localization.chooseAnotherRepository}</Button>
        {onRetry && (
          <Button autoFocus={true} color="primary" variant="contained" onClick={onRetry}>
            {localization.retrySignIn}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
