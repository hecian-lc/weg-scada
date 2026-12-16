// Tipos de src/marca/hecian-estados.js (copia sin cambios del repo de marca, estados/). No editar el .js.
import type * as ReactNS from 'react'

export type Prioridad = 'alta' | 'media' | 'baja' | 'invalido' | 'suprimida' | 'fuera-de-servicio'
export type Variante = 'sin-reconocer' | 'reconocida' | 'normalizada'

export interface Simbolo { etiqueta: string; cuerpo: string }
export const SIMBOLOS: Record<string, Simbolo>

export function idEstado(prioridad: Prioridad, variante?: Variante): string
export function simboloEstado(prioridad: Prioridad, variante?: Variante, opciones?: { tamano?: number; titulo?: string }): string

export interface SimboloEstadoProps extends Omit<ReactNS.SVGProps<SVGSVGElement>, 'children'> {
  prioridad: Prioridad
  variante?: Variante
  tamano?: number
  titulo?: string
  className?: string
}
export function crearSimboloReact(React: typeof ReactNS): (props: SimboloEstadoProps) => ReactNS.ReactElement | null

export type PrioridadContador = 'alta' | 'media' | 'baja' | 'invalido'
export type TamanoContador = 'chico' | 'grande'
export function claseContador(prioridad: PrioridadContador, cantidad: number, tamano?: TamanoContador): string
export function textoContador(cantidad: number): string
export function contadorEstado(prioridad: PrioridadContador, cantidad: number, que?: string, opciones?: { tamano?: TamanoContador }): string

export interface ContadorEstadoProps extends Omit<ReactNS.HTMLAttributes<HTMLSpanElement>, 'children'> {
  prioridad: PrioridadContador
  cantidad: number
  que?: string
  tamano?: TamanoContador
  className?: string
}
export function crearContadorReact(React: typeof ReactNS): (props: ContadorEstadoProps) => ReactNS.ReactElement
