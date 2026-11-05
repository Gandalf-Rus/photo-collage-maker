let photos = [];
let rowLength = 3;
let aspectRatio = 1;
let spacing = 10;
let padding = 10;
let borderRadiusPercent = 0;
let currentCropIndex = null;
let cropState = null;

const grid = document.getElementById('grid');
const rowLengthInput = document.getElementById('rowLength');
const aspectRatioInput = document.getElementById('aspectRatio');
const spacingInput = document.getElementById('spacing');
const paddingInput = document.getElementById('padding');
const borderRadiusInput = document.getElementById('borderRadius');
const borderRadiusValue = document.getElementById('borderRadiusValue');
const exportQualityInput = document.getElementById('exportQuality');
const photoUpload = document.getElementById('photoUpload');
const cropModal = document.getElementById('cropModal');
const previewModal = document.getElementById('previewModal');
const previewCanvas = document.getElementById('previewCanvas');
const cropCanvas = document.getElementById('cropCanvas');

function getMaxPhotoDimensions() {
    if (photos.length === 0) {
        return { maxWidth: 1000, maxHeight: 1000 };
    }
    let maxWidth = 0;
    let maxHeight = 0;
    photos.forEach(photo => {
        let w, h;
        if (photo.cropData) {
            w = photo.cropData.width;
            h = photo.cropData.height;
        } else {
            w = photo.original.naturalWidth || photo.original.width;
            h = photo.original.naturalHeight || photo.original.height;
        }
        if (w > maxWidth) maxWidth = w;
        if (h > maxHeight) maxHeight = h;
    });
    return {
        maxWidth: maxWidth || 1000,
        maxHeight: maxHeight || 1000
    };
}

function getEffectiveAspectRatio() {
    if (aspectRatioInput.value === 'free') {
        const { maxWidth, maxHeight } = getMaxPhotoDimensions();
        return maxWidth / maxHeight;
    }
    return parseFloat(aspectRatioInput.value) || 1;
}

rowLengthInput.addEventListener('change', updateGrid);
aspectRatioInput.addEventListener('change', () => {
    updateGrid();
});
spacingInput.addEventListener('change', (e) => {
    spacing = parseInt(e.target.value);
    updateGrid();
});
paddingInput.addEventListener('change', (e) => {
    padding = parseInt(e.target.value);
    updateGrid();
});
borderRadiusInput.addEventListener('input', (e) => {
    borderRadiusPercent = parseInt(e.target.value);
    borderRadiusValue.textContent = borderRadiusPercent;
    updateGrid();
});

photoUpload.addEventListener('change', handlePhotoUpload);
document.getElementById('previewBtn').addEventListener('click', showPreview);
document.getElementById('downloadBtn').addEventListener('click', downloadCollage);
document.getElementById('cropSaveBtn').addEventListener('click', saveCrop);
document.getElementById('cropResetBtn').addEventListener('click', resetCrop);
document.getElementById('cropCancelBtn').addEventListener('click', () => {
    cropModal.classList.remove('active');
});
document.getElementById('closePreviewBtn').addEventListener('click', () => {
    previewModal.classList.remove('active');
});

window.addEventListener('resize', () => {
    if (photos.length > 0) updateGridItemRadius();
});

document.addEventListener('click', (e) => {
    if (!e.target.closest('.grid-item')) {
        document.querySelectorAll('.controls-overlay').forEach(o => o.classList.remove('active'));
    }
});

function handlePhotoUpload(e) {
    const files = Array.from(e.target.files);
    
    files.forEach(file => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                photos.push({
                    original: img,
                    data: event.target.result,
                    cropData: null
                });
                updateGrid();
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    });
    
    e.target.value = '';
}

function updateGrid() {
    rowLength = parseInt(rowLengthInput.value) || 3;
    spacing = parseInt(spacingInput.value) || 0;
    padding = parseInt(paddingInput.value) || 0;
    borderRadiusPercent = parseInt(borderRadiusInput.value) || 0;
    aspectRatio = getEffectiveAspectRatio();
    
    grid.style.gridTemplateColumns = `repeat(${rowLength}, 1fr)`;
    grid.style.gap = spacing + 'px';
    grid.style.padding = padding + 'px';
    
    grid.innerHTML = '';
    
    photos.forEach((photo, index) => {
        const item = document.createElement('div');
        item.className = 'grid-item';
        item.draggable = true;
        item.dataset.index = index;
        item.style.aspectRatio = aspectRatio;
        
        const img = document.createElement('img');
        img.src = getDisplayImage(photo);
        img.onload = () => updateGridItemRadius();
        
        const overlay = document.createElement('div');
        overlay.className = 'controls-overlay';
        
        const cropBtn = document.createElement('button');
        cropBtn.textContent = 'Crop';
        cropBtn.onclick = (e) => {
            e.stopPropagation();
            openCropModal(index);
        };
        
        const deleteBtn = document.createElement('button');
        deleteBtn.textContent = 'Delete';
        deleteBtn.onclick = (e) => {
            e.stopPropagation();
            deletePhoto(index);
        };
        
        overlay.appendChild(cropBtn);
        overlay.appendChild(deleteBtn);
        
        item.appendChild(img);
        item.appendChild(overlay);
        
        item.addEventListener('dragstart', handleDragStart);
        item.addEventListener('dragover', handleDragOver);
        item.addEventListener('drop', handleDrop);
        item.addEventListener('dragend', handleDragEnd);
        item.addEventListener('dragenter', handleDragEnter);
        item.addEventListener('dragleave', handleDragLeave);
        
        item.addEventListener('touchstart', handleTouchStart, { passive: false });
        item.addEventListener('touchmove', handleTouchMove, { passive: false });
        item.addEventListener('touchend', handleTouchEnd);
        
        item.addEventListener('click', handleItemTap);
        
        grid.appendChild(item);
    });
    
    updateGridItemRadius();
}

function updateGridItemRadius() {
    const items = grid.querySelectorAll('.grid-item');
    if (items.length === 0) return;
    
    items.forEach(item => {
        const img = item.querySelector('img');
        if (img) {
            const rect = img.getBoundingClientRect();
            const width = rect.width || item.clientWidth;
            const height = rect.height || item.clientHeight;
            const smallerDimension = Math.min(width, height);
            const radius = (borderRadiusPercent / 100) * smallerDimension;
            img.style.borderRadius = radius + 'px';
        }
    });
}

function getDisplayImage(photo) {
    if (photo.cropData) {
        return photo.cropData.croppedImage;
    }
    return photo.data;
}

function deletePhoto(index) {
    photos.splice(index, 1);
    updateGrid();
}

// Drag and Drop
let draggedElement = null;
let draggedIndex = null;

function handleDragStart(e) {
    draggedElement = e.currentTarget;
    draggedIndex = parseInt(e.currentTarget.dataset.index);
    e.currentTarget.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
}

function handleDragEnter(e) {
    if (e.currentTarget !== draggedElement) {
        e.currentTarget.classList.add('drag-over');
    }
}

function handleDragLeave(e) {
    e.currentTarget.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    
    const dropTarget = e.currentTarget;
    dropTarget.classList.remove('drag-over');
    
    const dropIndex = parseInt(dropTarget.dataset.index);
    
    if (draggedIndex !== null && draggedIndex !== dropIndex) {
        // Swap photos
        const temp = photos[draggedIndex];
        photos[draggedIndex] = photos[dropIndex];
        photos[dropIndex] = temp;
        updateGrid();
    }
}

function handleDragEnd(e) {
    e.currentTarget.classList.remove('dragging');
    document.querySelectorAll('.grid-item').forEach(item => {
        item.classList.remove('drag-over');
    });
    draggedElement = null;
    draggedIndex = null;
}

// Touch drag and drop
let touchDraggedElement = null;
let touchDraggedIndex = null;
let touchStartX = 0;
let touchStartY = 0;
let touchCurrentDropTarget = null;
let touchLongPressTimer = null;
let touchIsDragging = false;
let touchWasDragging = false;

function handleTouchStart(e) {
    touchWasDragging = false;
    const item = e.currentTarget;
    touchDraggedElement = item;
    touchDraggedIndex = parseInt(item.dataset.index);
    
    const touch = e.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    touchIsDragging = false;
    
    touchLongPressTimer = setTimeout(() => {
        touchIsDragging = true;
        item.classList.add('dragging');
        item.style.position = 'relative';
        item.style.zIndex = '1000';
        item.style.transform = 'scale(1.05)';
        item.style.opacity = '0.8';
    }, 200);
}

function handleTouchMove(e) {
    if (!touchIsDragging || !touchDraggedElement) return;
    
    e.preventDefault();
    
    const touch = e.touches[0];
    const items = document.querySelectorAll('.grid-item');
    
    touchDraggedElement.style.transform = `scale(1.05) translate(${touch.clientX - touchStartX}px, ${touch.clientY - touchStartY}px)`;
    
    items.forEach(item => {
        if (item === touchDraggedElement) return;
        
        const rect = item.getBoundingClientRect();
        const isOver = touch.clientX >= rect.left && touch.clientX <= rect.right &&
                       touch.clientY >= rect.top && touch.clientY <= rect.bottom;
        
        if (isOver && item !== touchCurrentDropTarget) {
            if (touchCurrentDropTarget) {
                touchCurrentDropTarget.classList.remove('drag-over');
            }
            item.classList.add('drag-over');
            touchCurrentDropTarget = item;
        } else if (!isOver && item === touchCurrentDropTarget) {
            item.classList.remove('drag-over');
            touchCurrentDropTarget = null;
        }
    });
}

function handleTouchEnd(e) {
    clearTimeout(touchLongPressTimer);
    
    if (touchDraggedElement) {
        touchDraggedElement.classList.remove('dragging');
        touchDraggedElement.style.position = '';
        touchDraggedElement.style.zIndex = '';
        touchDraggedElement.style.transform = '';
        touchDraggedElement.style.opacity = '';
    }
    
    if (touchIsDragging && touchCurrentDropTarget && touchDraggedIndex !== null) {
        touchWasDragging = true;
        const dropIndex = parseInt(touchCurrentDropTarget.dataset.index);
        
        if (touchDraggedIndex !== dropIndex) {
            const temp = photos[touchDraggedIndex];
            photos[touchDraggedIndex] = photos[dropIndex];
            photos[dropIndex] = temp;
            updateGrid();
        }
    }
    
    document.querySelectorAll('.grid-item').forEach(item => {
        item.classList.remove('drag-over');
    });
    
    touchDraggedElement = null;
    touchDraggedIndex = null;
    touchCurrentDropTarget = null;
    touchIsDragging = false;
}

function handleItemTap(e) {
    if (touchIsDragging || touchWasDragging) {
        touchWasDragging = false;
        return;
    }
    
    const item = e.currentTarget;
    const overlay = item.querySelector('.controls-overlay');
    
    document.querySelectorAll('.grid-item').forEach(otherItem => {
        if (otherItem !== item) {
            otherItem.querySelector('.controls-overlay').classList.remove('active');
        }
    });
    
    overlay.classList.toggle('active');
}


// Crop functionality
function openCropModal(index) {
    currentCropIndex = index;
    const photo = photos[index];
    
    cropModal.classList.add('active');
    
    const img = photo.original;
    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const maxWidth = Math.min(viewportWidth * 0.85, 800);
    const maxHeight = Math.min(viewportHeight * 0.6, 600);
    
    let canvasWidth = naturalW;
    let canvasHeight = naturalH;
    
    if (canvasWidth > maxWidth) {
        canvasHeight = (maxWidth / canvasWidth) * canvasHeight;
        canvasWidth = maxWidth;
    }
    if (canvasHeight > maxHeight) {
        canvasWidth = (maxHeight / canvasHeight) * canvasWidth;
        canvasHeight = maxHeight;
    }
    
    canvasWidth = Math.round(canvasWidth);
    canvasHeight = Math.round(canvasHeight);
    
    cropCanvas.width = canvasWidth;
    cropCanvas.height = canvasHeight;
    cropCanvas.style.width = canvasWidth + 'px';
    cropCanvas.style.height = canvasHeight + 'px';
    
    const container = document.getElementById('cropContainer');
    container.style.width = canvasWidth + 'px';
    container.style.height = canvasHeight + 'px';
    
    const ctx = cropCanvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
    
    const isFree = aspectRatioInput.value === 'free';
    const targetRatio = isFree ? null : getEffectiveAspectRatio();
    
    if (photo.cropData) {
        // Use existing crop data
        const scale = canvasWidth / naturalW;
        let x = Math.round(photo.cropData.x * scale);
        let y = Math.round(photo.cropData.y * scale);
        let width = Math.round(photo.cropData.width * scale);
        let height = Math.round(photo.cropData.height * scale);
        
        width = Math.min(width, canvasWidth);
        height = Math.min(height, canvasHeight);
        x = Math.max(0, Math.min(x, canvasWidth - width));
        y = Math.max(0, Math.min(y, canvasHeight - height));
        
        cropState = { x, y, width, height };
    } else {
        if (isFree) {
            // In free ratio mode: initialize to a generous 90% box centered
            const cropWidth = Math.round(canvasWidth * 0.9);
            const cropHeight = Math.round(canvasHeight * 0.9);
            cropState = {
                x: Math.round((canvasWidth - cropWidth) / 2),
                y: Math.round((canvasHeight - cropHeight) / 2),
                width: cropWidth,
                height: cropHeight
            };
        } else {
            let cropWidth = canvasWidth * 0.8;
            let cropHeight = cropWidth / targetRatio;
            
            if (cropHeight > canvasHeight) {
                cropHeight = canvasHeight;
                cropWidth = cropHeight * targetRatio;
            }
            if (cropWidth > canvasWidth) {
                cropWidth = canvasWidth;
                cropHeight = cropWidth / targetRatio;
            }
            
            cropWidth = Math.round(cropWidth);
            cropHeight = Math.round(cropHeight);
            
            cropState = {
                x: Math.round((canvasWidth - cropWidth) / 2),
                y: Math.round((canvasHeight - cropHeight) / 2),
                width: cropWidth,
                height: cropHeight
            };
        }
    }
    
    createCropUI();
}

function createCropUI() {
    const existing = document.querySelector('.crop-selection');
    if (existing) existing.remove();
    
    const container = document.getElementById('cropContainer');
    const selection = document.createElement('div');
    selection.className = 'crop-selection';
    
    updateCropSelection(selection);
    
    ['nw', 'ne', 'sw', 'se', 'n', 's', 'w', 'e'].forEach(pos => {
        const handle = document.createElement('div');
        handle.className = `crop-handle ${pos}`;
        handle.addEventListener('mousedown', (e) => startResize(e, pos));
        handle.addEventListener('touchstart', (e) => startResize(e, pos), { passive: false });
        selection.appendChild(handle);
    });
    
    selection.addEventListener('mousedown', startDrag);
    selection.addEventListener('touchstart', startDrag, { passive: false });
    container.appendChild(selection);
}

function updateCropSelection(selection) {
    selection.style.left = cropState.x + 'px';
    selection.style.top = cropState.y + 'px';
    selection.style.width = cropState.width + 'px';
    selection.style.height = cropState.height + 'px';
}

function startDrag(e) {
    if (e.target.classList.contains('crop-handle')) return;
    e.preventDefault();
    
    const selection = document.querySelector('.crop-selection');
    const isTouch = e.type === 'touchstart';
    const startX = isTouch ? e.touches[0].clientX : e.clientX;
    const startY = isTouch ? e.touches[0].clientY : e.clientY;
    const startLeft = cropState.x;
    const startTop = cropState.y;
    
    function onMove(e) {
        if (e.cancelable) e.preventDefault();
        const cx = isTouch ? (e.touches && e.touches[0] ? e.touches[0].clientX : startX) : e.clientX;
        const cy = isTouch ? (e.touches && e.touches[0] ? e.touches[0].clientY : startY) : e.clientY;
        const dx = cx - startX;
        const dy = cy - startY;
        
        cropState.x = Math.max(0, Math.min(startLeft + dx, cropCanvas.width - cropState.width));
        cropState.y = Math.max(0, Math.min(startTop + dy, cropCanvas.height - cropState.height));
        
        updateCropSelection(selection);
    }
    
    function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.removeEventListener('touchmove', onMove);
        document.removeEventListener('touchend', onUp);
    }
    
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onUp);
}

function startResize(e, position) {
    e.preventDefault();
    e.stopPropagation();
    
    const selection = document.querySelector('.crop-selection');
    const isTouch = e.type === 'touchstart';
    const startX = isTouch ? e.touches[0].clientX : e.clientX;
    const startY = isTouch ? e.touches[0].clientY : e.clientY;
    const startCrop = { ...cropState };
    
    const isFree = aspectRatioInput.value === 'free';
    const currentRatio = isFree ? null : getEffectiveAspectRatio();
    const minSize = 30;
    
    function onMove(e) {
        if (e.cancelable) e.preventDefault();
        
        const cx = isTouch ? (e.touches && e.touches[0] ? e.touches[0].clientX : startX) : e.clientX;
        const cy = isTouch ? (e.touches && e.touches[0] ? e.touches[0].clientY : startY) : e.clientY;
        const dx = cx - startX;
        const dy = cy - startY;
        
        let newX = startCrop.x;
        let newY = startCrop.y;
        let newWidth = startCrop.width;
        let newHeight = startCrop.height;
        
        if (isFree) {
            // Freeform resize: each handle moves independently in any aspect ratio
            if (position.includes('e')) {
                const right = Math.min(cropCanvas.width, Math.max(startCrop.x + minSize, startCrop.x + startCrop.width + dx));
                newWidth = right - startCrop.x;
            } else if (position.includes('w')) {
                const left = Math.max(0, Math.min(startCrop.x + startCrop.width - minSize, startCrop.x + dx));
                newWidth = (startCrop.x + startCrop.width) - left;
                newX = left;
            }
            
            if (position.includes('s')) {
                const bottom = Math.min(cropCanvas.height, Math.max(startCrop.y + minSize, startCrop.y + startCrop.height + dy));
                newHeight = bottom - startCrop.y;
            } else if (position.includes('n')) {
                const top = Math.max(0, Math.min(startCrop.y + startCrop.height - minSize, startCrop.y + dy));
                newHeight = (startCrop.y + startCrop.height) - top;
                newY = top;
            }
        } else {
            // Fixed aspect ratio resize
            if (position === 'e') {
                newWidth = Math.max(minSize, Math.min(cropCanvas.width - startCrop.x, startCrop.width + dx));
                newHeight = newWidth / currentRatio;
                const centerY = startCrop.y + startCrop.height / 2;
                newY = centerY - newHeight / 2;
                if (newY < 0) {
                    newY = 0;
                } else if (newY + newHeight > cropCanvas.height) {
                    newY = cropCanvas.height - newHeight;
                }
                if (newHeight > cropCanvas.height) {
                    newHeight = cropCanvas.height;
                    newWidth = newHeight * currentRatio;
                    newY = 0;
                }
            } else if (position === 'w') {
                const right = startCrop.x + startCrop.width;
                newWidth = Math.max(minSize, Math.min(right, startCrop.width - dx));
                newHeight = newWidth / currentRatio;
                newX = right - newWidth;
                const centerY = startCrop.y + startCrop.height / 2;
                newY = centerY - newHeight / 2;
                if (newY < 0) {
                    newY = 0;
                } else if (newY + newHeight > cropCanvas.height) {
                    newY = cropCanvas.height - newHeight;
                }
                if (newHeight > cropCanvas.height) {
                    newHeight = cropCanvas.height;
                    newWidth = newHeight * currentRatio;
                    newX = right - newWidth;
                    newY = 0;
                }
            } else if (position === 's') {
                newHeight = Math.max(minSize, Math.min(cropCanvas.height - startCrop.y, startCrop.height + dy));
                newWidth = newHeight * currentRatio;
                const centerX = startCrop.x + startCrop.width / 2;
                newX = centerX - newWidth / 2;
                if (newX < 0) {
                    newX = 0;
                } else if (newX + newWidth > cropCanvas.width) {
                    newX = cropCanvas.width - newWidth;
                }
                if (newWidth > cropCanvas.width) {
                    newWidth = cropCanvas.width;
                    newHeight = newWidth / currentRatio;
                    newX = 0;
                }
            } else if (position === 'n') {
                const bottom = startCrop.y + startCrop.height;
                newHeight = Math.max(minSize, Math.min(bottom, startCrop.height - dy));
                newWidth = newHeight * currentRatio;
                newY = bottom - newHeight;
                const centerX = startCrop.x + startCrop.width / 2;
                newX = centerX - newWidth / 2;
                if (newX < 0) {
                    newX = 0;
                } else if (newX + newWidth > cropCanvas.width) {
                    newX = cropCanvas.width - newWidth;
                }
                if (newWidth > cropCanvas.width) {
                    newWidth = cropCanvas.width;
                    newHeight = newWidth / currentRatio;
                    newY = bottom - newHeight;
                    newX = 0;
                }
            } else if (position === 'se') {
                const maxW = cropCanvas.width - startCrop.x;
                const maxH = cropCanvas.height - startCrop.y;
                let targetW = startCrop.width + dx;
                targetW = Math.max(minSize, Math.min(maxW, targetW));
                let targetH = targetW / currentRatio;
                if (targetH > maxH) {
                    targetH = maxH;
                    targetW = targetH * currentRatio;
                }
                newWidth = targetW;
                newHeight = targetH;
                newX = startCrop.x;
                newY = startCrop.y;
            } else if (position === 'sw') {
                const right = startCrop.x + startCrop.width;
                const maxW = right;
                const maxH = cropCanvas.height - startCrop.y;
                let targetW = startCrop.width - dx;
                targetW = Math.max(minSize, Math.min(maxW, targetW));
                let targetH = targetW / currentRatio;
                if (targetH > maxH) {
                    targetH = maxH;
                    targetW = targetH * currentRatio;
                }
                newWidth = targetW;
                newHeight = targetH;
                newX = right - newWidth;
                newY = startCrop.y;
            } else if (position === 'ne') {
                const bottom = startCrop.y + startCrop.height;
                const maxW = cropCanvas.width - startCrop.x;
                const maxH = bottom;
                let targetW = startCrop.width + dx;
                targetW = Math.max(minSize, Math.min(maxW, targetW));
                let targetH = targetW / currentRatio;
                if (targetH > maxH) {
                    targetH = maxH;
                    targetW = targetH * currentRatio;
                }
                newWidth = targetW;
                newHeight = targetH;
                newX = startCrop.x;
                newY = bottom - newHeight;
            } else if (position === 'nw') {
                const right = startCrop.x + startCrop.width;
                const bottom = startCrop.y + startCrop.height;
                const maxW = right;
                const maxH = bottom;
                let targetW = startCrop.width - dx;
                targetW = Math.max(minSize, Math.min(maxW, targetW));
                let targetH = targetW / currentRatio;
                if (targetH > maxH) {
                    targetH = maxH;
                    targetW = targetH * currentRatio;
                }
                newWidth = targetW;
                newHeight = targetH;
                newX = right - newWidth;
                newY = bottom - newHeight;
            }
        }
        
        cropState.x = Math.round(newX);
        cropState.y = Math.round(newY);
        cropState.width = Math.round(newWidth);
        cropState.height = Math.round(newHeight);
        
        updateCropSelection(selection);
    }
    
    function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.removeEventListener('touchmove', onMove);
        document.removeEventListener('touchend', onUp);
    }
    
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onUp);
}

function saveCrop() {
    const photo = photos[currentCropIndex];
    const img = photo.original;
    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    
    // Calculate scale back to original image
    const scale = naturalW / cropCanvas.width;
    
    const cropX = Math.round(cropState.x * scale);
    const cropY = Math.round(cropState.y * scale);
    const cropWidth = Math.round(cropState.width * scale);
    const cropHeight = Math.round(cropState.height * scale);
    
    // Create cropped image
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, cropWidth);
    canvas.height = Math.max(1, cropHeight);
    const ctx = canvas.getContext('2d');
    
    ctx.drawImage(img, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
    
    photos[currentCropIndex].cropData = {
        x: cropX,
        y: cropY,
        width: cropWidth,
        height: cropHeight,
        croppedImage: canvas.toDataURL('image/png')
    };
    
    cropModal.classList.remove('active');
    updateGrid();
}

function resetCrop() {
    if (currentCropIndex !== null && photos[currentCropIndex]) {
        photos[currentCropIndex].cropData = null;
    }
    cropModal.classList.remove('active');
    updateGrid();
}

// Preview and Download
async function showPreview() {
    if (photos.length === 0) {
        alert('Please add photos first');
        return;
    }
    
    await renderCollage(previewCanvas, 1200);
    previewModal.classList.add('active');
}

async function downloadCollage() {
    if (photos.length === 0) {
        alert('Please add photos first');
        return;
    }
    
    const qualityMode = exportQualityInput ? exportQualityInput.value : '3000';
    const tempCanvas = document.createElement('canvas');
    await renderCollage(tempCanvas, qualityMode);
    
    tempCanvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'collage.png';
        a.click();
        URL.revokeObjectURL(url);
    }, 'image/png');
}

function renderCollage(canvas, qualityOrMaxWidth) {
    const cols = rowLength;
    const rows = Math.ceil(photos.length / cols);
    const gap = spacing;
    const pad = padding;
    const currentRatio = getEffectiveAspectRatio();
    const maxDims = getMaxPhotoDimensions();
    
    let cellWidth, cellHeight;
    
    if (qualityOrMaxWidth === 'original') {
        if (aspectRatioInput.value === 'free') {
            cellWidth = maxDims.maxWidth;
            cellHeight = maxDims.maxHeight;
        } else {
            cellWidth = Math.max(maxDims.maxWidth, maxDims.maxHeight * currentRatio);
            cellHeight = cellWidth / currentRatio;
        }
        
        canvas.width = Math.round(cellWidth * cols + gap * (cols - 1) + pad * 2);
        canvas.height = Math.round(cellHeight * rows + gap * (rows - 1) + pad * 2);
    } else {
        const maxWidth = parseInt(qualityOrMaxWidth, 10) || 1200;
        const availableWidth = maxWidth - pad * 2;
        cellWidth = (availableWidth - gap * (cols - 1)) / cols;
        cellHeight = cellWidth / currentRatio;
        
        canvas.width = maxWidth;
        canvas.height = Math.round(cellHeight * rows + gap * (rows - 1) + pad * 2);
    }
    
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    photos.forEach((photo, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        
        const x = col * cellWidth + gap * col + pad;
        const y = row * cellHeight + gap * row + pad;
        
        const img = photo.original;
        let srcX, srcY, srcWidth, srcHeight;
        
        if (photo.cropData) {
            srcX = photo.cropData.x;
            srcY = photo.cropData.y;
            srcWidth = photo.cropData.width;
            srcHeight = photo.cropData.height;
        } else {
            srcX = 0;
            srcY = 0;
            srcWidth = img.naturalWidth || img.width;
            srcHeight = img.naturalHeight || img.height;
        }
        
        const photoRatio = srcWidth / srcHeight;
        const cellRatio = cellWidth / cellHeight;
        
        let destWidth, destHeight, destX, destY;
        
        if (photoRatio > cellRatio) {
            // Photo is wider than the cell: fit full width, center vertically (equal top & bottom offsets)
            destWidth = cellWidth;
            destHeight = cellWidth / photoRatio;
            destX = x;
            destY = y + (cellHeight - destHeight) / 2;
        } else {
            // Photo is taller than the cell: fit full height, center horizontally (equal left & right offsets)
            destHeight = cellHeight;
            destWidth = cellHeight * photoRatio;
            destX = x + (cellWidth - destWidth) / 2;
            destY = y;
        }
        
        const smallerDimension = Math.min(destWidth, destHeight);
        const radius = (borderRadiusPercent / 100) * smallerDimension;
        
        if (radius > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(destX, destY, destWidth, destHeight, radius);
            ctx.clip();
            ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, destX, destY, destWidth, destHeight);
            ctx.restore();
        } else {
            ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, destX, destY, destWidth, destHeight);
        }
    });
    
    return Promise.resolve();
}