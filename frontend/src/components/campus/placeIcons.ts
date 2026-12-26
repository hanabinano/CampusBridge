import {
  BookOpen, BookOpenText, Building2, CircleDot, DoorOpen, Dumbbell, Flower2, GraduationCap,
  Hospital, Landmark as LandmarkIcon, Package, Utensils, Waves
} from '@lucide/vue'
import type { Landmark } from './landmarks'

const icons = { 地标: LandmarkIcon, 教学: GraduationCap, 生活: Building2, 运动: CircleDot, 校门: DoorOpen }
const special = new Map(Object.entries({
  library: BookOpenText, lake: Waves, hospital: Hospital, logistics: Package, gym: Dumbbell,
  cherry: Flower2, crabapple: Flower2, 'study-west': BookOpen, 'study-east': BookOpen
}))

export function placeIcon(place: Landmark) {
  if (place.id.startsWith('dining-')) return Utensils
  return special.get(place.id) ?? icons[place.category]
}
