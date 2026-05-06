let photos = [];
let rowLength = 3;
let aspectRatio = 1;
let spacing = 10;
let currentCropIndex = null;
let cropState = null;

const grid = document.getElementById('grid');
const rowLengthInput = document.getElementById('rowLength');
const aspectRatioInput = document.getElementById('aspectRatio');
const spacingInput = document.getElementById('spacing');
const photoUpload = document.getElementById('photoUpload');
const cropModal = document.getElementById('cropModal');
const previewModal = document.getElementById('previewModal');
const previewCanvas = document.getElementById('previewCanvas');
const cropCanvas = document.getElementById('cropCanvas');

// Event listeners
rowLengthInput.addEventListener('change', updateGrid);
aspectRatioInput.addEventListener('change', (e) => {
    aspectRatio = parseFloat(e.target.value);
    updateGrid();
});
spacingInput.addEventListener('change', (e) => {
    spacing = parseInt(e.target.value);
    updateGrid();
});

photoUpload.addEventListener('change', handlePhotoUpload);
document.getElementById('previewBtn').addEventListener('click', showPreview);
document.getElementById('downloadBtn').addEventListener('click', downloadCollage);
document.getElementById('cropSaveBtn').addEventListener('click', saveCrop);
document.getElementById('cropCancelBtn').addEventListener('click', () => {
    cropModal.classList.remove('active');
});
document.getElementById('closePreviewBtn').addEventListener('click', () => {
    previewModal.classList.remove('active');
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
    
    grid.style.gridTemplateColumns = `repeat(${rowLength}, 1fr)`;
    grid.style.gap = spacing + 'px';
    grid.style.padding = spacing + 'px';
    
    grid.innerHTML = '';
    
    photos.forEach((photo, index) => {
        const item = document.createElement('div');
        item.className = 'grid-item';
        item.draggable = true;
        item.dataset.index = index;
        item.style.aspectRatio = aspectRatio;
        
        const img = document.createElement('img');
        img.src = getDisplayImage(photo);
        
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
        
        // Drag and drop
        item.addEventListener('dragstart', handleDragStart);
        item.addEventListener('dragover', handleDragOver);
        item.addEventListener('drop', handleDrop);
        item.addEventListener('dragend', handleDragEnd);
        item.addEventListener('dragenter', handleDragEnter);
        item.addEventListener('dragleave', handleDragLeave);
        
        grid.appendChild(item);
    });
}

function getDisplayImage(photo) {
    if (photo.cropData) {
        return photo.cropData.croppedImage;
    }
    
    // Auto-crop to aspect ratio if no manual crop
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = photo.original;
    
    const imgRatio = img.width / img.height;
    let srcWidth, srcHeight, srcX, srcY;
    
    if (imgRatio > aspectRatio) {
        // Image is wider - crop sides
        srcHeight = img.height;
        srcWidth = img.height * aspectRatio;
        srcX = (img.width - srcWidth) / 2;
        srcY = 0;
    } else {
        // Image is taller - crop top/bottom
        srcWidth = img.width;
        srcHeight = img.width / aspectRatio;
        srcX = 0;
        srcY = (img.height - srcHeight) / 2;
    }
    
    canvas.width = 400;
    canvas.height = 400 / aspectRatio;
    
    ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, 0, 0, canvas.width, canvas.height);
    
    return canvas.toDataURL('image/png');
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

// Crop functionality
function openCropModal(index) {
    currentCropIndex = index;
    const photo = photos[index];
    
    cropModal.classList.add('active');
    
    const img = photo.original;
    const maxWidth = 800;
    const maxHeight = 600;
    
    let canvasWidth = img.width;
    let canvasHeight = img.height;
    
    if (canvasWidth > maxWidth) {
        canvasHeight = (maxWidth / canvasWidth) * canvasHeight;
        canvasWidth = maxWidth;
    }
    if (canvasHeight > maxHeight) {
        canvasWidth = (maxHeight / canvasHeight) * canvasWidth;
        canvasHeight = maxHeight;
    }
    
    cropCanvas.width = canvasWidth;
    cropCanvas.height = canvasHeight;
    
    const ctx = cropCanvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
    
    // Initialize crop area
    
    const cropWidth = canvasWidth * 0.8;
    const cropHeight = cropWidth / aspectRatio;
    
    if (photo.cropData) {
        // Use existing crop data
        const scale = canvasWidth / img.width;
        cropState = {
            x: photo.cropData.x * scale,
            y: photo.cropData.y * scale,
            width: photo.cropData.width * scale,
            height: photo.cropData.height * scale
        };
    } else {
        cropState = {
            x: (canvasWidth - cropWidth) / 2,
            y: (canvasHeight - cropHeight) / 2,
            width: cropWidth,
            height: cropHeight
        };
    }
    
    createCropUI();
}

function createCropUI() {
    // Remove existing crop UI
    const existing = document.querySelector('.crop-selection');
    if (existing) existing.remove();
    
    const container = document.getElementById('cropContainer');
    const selection = document.createElement('div');
    selection.className = 'crop-selection';
    
    updateCropSelection(selection);
    
    // Add handles
    ['nw', 'ne', 'sw', 'se', 'n', 's', 'w', 'e'].forEach(pos => {
        const handle = document.createElement('div');
        handle.className = `crop-handle ${pos}`;
        handle.addEventListener('mousedown', (e) => startResize(e, pos));
        selection.appendChild(handle);
    });
    
    selection.addEventListener('mousedown', startDrag);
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
    
    const selection = e.currentTarget;
    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = cropState.x;
    const startTop = cropState.y;
    
    function onMouseMove(e) {
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        
        cropState.x = Math.max(0, Math.min(startLeft + dx, cropCanvas.width - cropState.width));
        cropState.y = Math.max(0, Math.min(startTop + dy, cropCanvas.height - cropState.height));
        
        updateCropSelection(selection);
    }
    
    function onMouseUp() {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    }
    
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
}

function startResize(e, position) {
    e.preventDefault();
    e.stopPropagation();
    
    const selection = document.querySelector('.crop-selection');
    const startX = e.clientX;
    const startY = e.clientY;
    const startCrop = {...cropState};
    
    function onMouseMove(e) {
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        
        let newX = startCrop.x;
        let newY = startCrop.y;
        let newWidth = startCrop.width;
        let newHeight = startCrop.height;
        
        // Handle horizontal changes
        if (position.includes('w')) {
            newWidth = startCrop.width - dx;
            newX = startCrop.x + dx;
        } else if (position.includes('e')) {
            newWidth = startCrop.width + dx;
        }
        
        // Constrain by aspect ratio
        newHeight = newWidth / aspectRatio;
        
        // Handle vertical position adjustment
        if (position.includes('n')) {
            newY = startCrop.y + startCrop.height - newHeight;
        } else if (position.includes('s')) {
            newY = startCrop.y;
        } else if (position === 'w' || position === 'e') {
            newY = startCrop.y + (startCrop.height - newHeight) / 2;
        }
        
        // Ensure within bounds
        if (newWidth > 50 && newHeight > 50 &&
            newX >= 0 && newY >= 0 &&
            newX + newWidth <= cropCanvas.width &&
            newY + newHeight <= cropCanvas.height) {
            
            cropState.x = newX;
            cropState.y = newY;
            cropState.width = newWidth;
            cropState.height = newHeight;
            
            updateCropSelection(selection);
        }
    }
    
    function onMouseUp() {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    }
    
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
}

function saveCrop() {
    const photo = photos[currentCropIndex];
    const img = photo.original;
    
    // Calculate scale back to original image
    const scale = img.width / cropCanvas.width;
    
    const cropX = cropState.x * scale;
    const cropY = cropState.y * scale;
    const cropWidth = cropState.width * scale;
    const cropHeight = cropState.height * scale;
    
    // Create cropped image
    const canvas = document.createElement('canvas');
    canvas.width = cropWidth;
    canvas.height = cropHeight;
    const ctx = canvas.getContext('2d');
    
    ctx.drawImage(img, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
    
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
    
    const tempCanvas = document.createElement('canvas');
    await renderCollage(tempCanvas, 3000);
    
    tempCanvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'collage.png';
        a.click();
        URL.revokeObjectURL(url);
    }, 'image/png');
}

function renderCollage(canvas, maxWidth) {
    const cols = rowLength;
    const rows = Math.ceil(photos.length / cols);
    const gap = spacing;
    
    const cellWidth = (maxWidth - gap * (cols + 1)) / cols;
    const cellHeight = cellWidth / aspectRatio;
    
    canvas.width = maxWidth;
    canvas.height = cellHeight * rows + gap * (rows + 1);
    
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    const loadPromises = photos.map((photo, index) => {
        return new Promise((resolve) => {
            const col = index % cols;
            const row = Math.floor(index / cols);
            
            const x = col * cellWidth + gap * (col + 1);
            const y = row * cellHeight + gap * (row + 1);
            
            const img = new Image();
            img.onload = () => {
                ctx.drawImage(img, x, y, cellWidth, cellHeight);
                resolve();
            };
            img.src = getDisplayImage(photo);
        });
    });
    
    return Promise.all(loadPromises);
}