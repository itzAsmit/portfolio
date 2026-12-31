declare module '*?full-webp' {
  const url: string
  export default url
}

declare module '*?responsive' {
  const image: { src: string; srcSet?: string; thumbnail: string; aspectRatio: number }
  export default image
}
