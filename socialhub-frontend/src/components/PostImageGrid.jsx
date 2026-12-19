/**
 * PostImageGrid — displays post images in a Facebook-style grid layout:
 *   1 image  → full-width
 *   2 images → side by side (50/50)
 *   3 images → 1 large left + 2 stacked right
 *   4 images → 2×2 grid
 *   5+ images → 2×2 grid, 4th cell shows the 4th image dimmed with "+N" overlay
 */
export default function PostImageGrid({ images, onClick }) {
  if (!images || images.length === 0) return null;

  const count = images.length;

  const handleClick = (e, index) => {
    e.stopPropagation();
    if (onClick) onClick(index);
  };

  // Shared cell styles
  const cellBase =
    "overflow-hidden bg-zinc-100 dark:bg-zinc-900 cursor-pointer relative select-none";
  const imgStyle = "w-full h-full object-cover";

  if (count === 1) {
    return (
      <div
        className={`${cellBase} rounded-xl mb-2 max-h-[520px]`}
        onClick={(e) => handleClick(e, 0)}
      >
        <img
          src={images[0]}
          alt="Post image 1"
          className="w-full h-auto max-h-[520px] object-contain"
          loading="lazy"
        />
      </div>
    );
  }

  if (count === 2) {
    return (
      <div className="grid grid-cols-2 gap-1 mb-2 rounded-xl overflow-hidden h-64 sm:h-72">
        {images.map((src, i) => (
          <div
            key={i}
            className={cellBase}
            onClick={(e) => handleClick(e, i)}
          >
            <img src={src} alt={`Post image ${i + 1}`} className={imgStyle} loading="lazy" />
          </div>
        ))}
      </div>
    );
  }

  if (count === 3) {
    return (
      <div className="grid grid-cols-2 gap-1 mb-2 rounded-xl overflow-hidden h-64 sm:h-72">
        {/* Left: 1 large */}
        <div
          className={`${cellBase} row-span-2`}
          onClick={(e) => handleClick(e, 0)}
        >
          <img src={images[0]} alt="Post image 1" className={imgStyle} loading="lazy" />
        </div>
        {/* Right: 2 stacked */}
        <div className="grid grid-rows-2 gap-1 h-full">
          {images.slice(1).map((src, i) => (
            <div
              key={i + 1}
              className={cellBase}
              onClick={(e) => handleClick(e, i + 1)}
            >
              <img src={src} alt={`Post image ${i + 2}`} className={imgStyle} loading="lazy" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (count === 4) {
    return (
      <div className="grid grid-cols-2 gap-1 mb-2 rounded-xl overflow-hidden h-64 sm:h-72">
        {images.map((src, i) => (
          <div
            key={i}
            className={cellBase}
            onClick={(e) => handleClick(e, i)}
          >
            <img src={src} alt={`Post image ${i + 1}`} className={imgStyle} loading="lazy" />
          </div>
        ))}
      </div>
    );
  }

  // 5+ images: show first 4, 4th cell dimmed with "+N" overlay
  const extra = count - 4; // images not shown
  return (
    <div className="grid grid-cols-2 gap-1 mb-2 rounded-xl overflow-hidden h-64 sm:h-72">
      {images.slice(0, 3).map((src, i) => (
        <div
          key={i}
          className={cellBase}
          onClick={(e) => handleClick(e, i)}
        >
          <img src={src} alt={`Post image ${i + 1}`} className={imgStyle} loading="lazy" />
        </div>
      ))}
      {/* 4th cell: dimmed image + count overlay */}
      <div
        className={`${cellBase}`}
        onClick={(e) => handleClick(e, 3)}
      >
        <img src={images[3]} alt="Post image 4" className={`${imgStyle} brightness-50`} loading="lazy" />
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-white text-2xl font-bold drop-shadow-lg">
            +{extra + 1}
          </span>
        </div>
      </div>
    </div>
  );
}
