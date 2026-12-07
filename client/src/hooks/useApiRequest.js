import { useCallback, useEffect, useReducer, useState } from 'react'

function requestStateReducer(state, action) {
  if (action.type === 'resolved') {
    return {
      data: action.data,
      error: null,
      request: action.request,
      requestNumber: action.requestNumber,
    }
  }

  return {
    ...state,
    error: action.error,
    request: action.request,
    requestNumber: action.requestNumber,
  }
}

function useApiRequest(request) {
  if (typeof request !== 'function') {
    throw new TypeError('useApiRequest requires a request function.')
  }

  const [requestNumber, setRequestNumber] = useState(0)
  const [state, dispatch] = useReducer(requestStateReducer, {
    data: undefined,
    error: null,
    request: null,
    requestNumber: -1,
  })

  const refetch = useCallback(() => {
    setRequestNumber((currentNumber) => currentNumber + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let isCurrentRequest = true

    Promise.resolve()
      .then(() => request({ signal: controller.signal }))
      .then((data) => {
        if (isCurrentRequest) {
          dispatch({
            type: 'resolved',
            data,
            request,
            requestNumber,
          })
        }
      })
      .catch((error) => {
        if (
          isCurrentRequest &&
          !controller.signal.aborted &&
          error?.code !== 'REQUEST_ABORTED'
        ) {
          dispatch({
            type: 'rejected',
            error:
              error instanceof Error ? error : new Error('The request failed.'),
            request,
            requestNumber,
          })
        }
      })

    return () => {
      isCurrentRequest = false
      controller.abort()
    }
  }, [request, requestNumber])

  const isLoading =
    state.request !== request ||
    state.requestNumber !== requestNumber

  return {
    data: state.data,
    error: isLoading ? null : state.error,
    isLoading,
    refetch,
  }
}

export default useApiRequest
