import { request } from './http'
import type { JsonBody, Result } from './types'

export type DeliveryStage = JsonBody<'advanceDeliveryStage'>['stage']
export type Journey = Result<'getDeliveryJourney'>

export function deliveryApi(taskId: number) {
  const url = '/tasks/' + taskId + '/delivery'
  return {
    read: () => request<Journey>({ url, method: 'GET', timeout: 8000 }),
    advance: (data: JsonBody<'advanceDeliveryStage'>) =>
      request<Result<'advanceDeliveryStage'>>({ url: url + '/stage', method: 'PUT', data }),
    start: (data: JsonBody<'startDeliverySharing'>) =>
      request<Result<'startDeliverySharing'>>({ url: url + '/sharing', method: 'POST', data, timeout: 10000 }),
    report: (data: JsonBody<'updateDeliveryPosition'>) =>
      request<Result<'updateDeliveryPosition'>>({ url: url + '/position', method: 'PUT', data, timeout: 8000 }),
    stop: (data: JsonBody<'stopDeliverySharing'>) =>
      request<Result<'stopDeliverySharing'>>({ url: url + '/sharing/stop', method: 'POST', data, timeout: 8000 })
  }
}
