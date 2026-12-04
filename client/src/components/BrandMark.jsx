import React from 'react';
import mindflowMark from '../assets/mindflow-mark.png';

const BrandMark = ({ className = '' }) => (
  <span aria-hidden="true" className={`brand-mark ${className}`.trim()}>
    <img
      src={mindflowMark}
      alt=""
      width={40}
      height={18}
      decoding="async"
      className="h-full w-full object-contain block select-none"
    />
  </span>
);

export default BrandMark;
