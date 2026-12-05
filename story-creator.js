
/* =====================================
   CHATVAULT STORY CREATOR
===================================== */

const photoInput = document.getElementById("creatorPhoto");
const videoInput = document.getElementById("creatorVideo");
const musicInput = document.getElementById("creatorMusic");

const preview = document.getElementById("creatorPreview");
const placeholder = document.getElementById("creatorPlaceholder");
const caption = document.getElementById("creatorCaption");
const captionPreview = document.getElementById("creatorCaptionPreview");

const cameraButton = document.getElementById("creatorCamera");
const cameraArea = document.getElementById("creatorCameraArea");
const cameraVideo = document.getElementById("creatorCameraVideo");

const audioPlayer = document.getElementById("creatorAudio");
const statusText = document.getElementById("creatorStatus");

let selectedMedia = null;
let selectedMediaType = null;
let mediaPreviewUrl = null;
let musicPreviewUrl = null;
let cameraStream = null;
let selectedSticker = "";

/* BACK BUTTON */

document.getElementById("exitCreator")?.addEventListener("click", () => {
  window.location.href = "friends.html";
});

/* SHOW MEDIA PREVIEW */

function showStoryMedia(file, type) {
  if (!file) return;

  if (mediaPreviewUrl) {
    URL.revokeObjectURL(mediaPreviewUrl);
  }

  selectedMedia = file;
  selectedMediaType = type;
  mediaPreviewUrl = URL.createObjectURL(file);

  placeholder.hidden = true;

  preview.querySelectorAll("img, video").forEach(element => {
    element.remove();
  });

  const media = document.createElement(type === "image" ? "img" : "video");

  media.src = mediaPreviewUrl;

  if (type === "video") {
    media.controls = true;
    media.playsInline = true;
  }

  preview.prepend(media);

  updateCaptionPreview();

  statusText.textContent = "Preview ready.";
}

/* PHOTO SELECTION */

photoInput?.addEventListener("change", () => {
  const file = photoInput.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    statusText.textContent = "Please choose an image.";
    photoInput.value = "";
    return;
  }

  showStoryMedia(file, "image");
  videoInput.value = "";
});

/* VIDEO SELECTION */

videoInput?.addEventListener("change", () => {
  const file = videoInput.files[0];

  if (!file) return;

  if (!file.type.startsWith("video/")) {
    statusText.textContent = "Please choose a video.";
    videoInput.value = "";
    return;
  }

  if (file.size > 50 * 1024 * 1024) {
    statusText.textContent = "Please choose a video smaller than 50 MB.";
    videoInput.value = "";
    return;
  }

  showStoryMedia(file, "video");
  photoInput.value = "";
});

/* CAPTION PREVIEW */

function updateCaptionPreview() {
  captionPreview.textContent =
    [caption.value.trim(), selectedSticker].filter(Boolean).join(" ");
}

caption?.addEventListener("input", updateCaptionPreview);

/* STICKERS */

document.querySelectorAll("[data-sticker]").forEach(button => {
  button.addEventListener("click", () => {
    selectedSticker = button.dataset.sticker;
    updateCaptionPreview();
  });
});

/* MUSIC */

musicInput?.addEventListener("change", () => {
  const file = musicInput.files[0];

  if (!file) return;

  if (!file.type.startsWith("audio/")) {
    statusText.textContent = "Please choose an audio file.";
    musicInput.value = "";
    return;
  }

  if (musicPreviewUrl) {
    URL.revokeObjectURL(musicPreviewUrl);
  }

  musicPreviewUrl = URL.createObjectURL(file);

  audioPlayer.src = musicPreviewUrl;
  audioPlayer.hidden = false;

  statusText.textContent = "Music selected. Press play to preview.";
});

/* CAMERA */

cameraButton?.addEventListener("click", async () => {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false
    });

    cameraVideo.srcObject = cameraStream;
    cameraArea.hidden = false;
    statusText.textContent = "Camera ready.";
  } catch (error) {
    console.error("Camera error:", error);
    statusText.textContent =
      "Camera permission was denied or the camera is unavailable.";
  }
});

/* CLOSE CAMERA */

function closeCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  cameraVideo.srcObject = null;
  cameraArea.hidden = true;
}

document.getElementById("closeCreatorCamera")
  ?.addEventListener("click", closeCamera);

/* CAPTURE PHOTO */

document.getElementById("captureCreatorPhoto")
  ?.addEventListener("click", () => {
    if (!cameraStream) return;

    const canvas = document.createElement("canvas");

    canvas.width = cameraVideo.videoWidth;
    canvas.height = cameraVideo.videoHeight;

    const context = canvas.getContext("2d");

    context.drawImage(
      cameraVideo,
      0,
      0,
      canvas.width,
      canvas.height
    );

    canvas.toBlob(blob => {
      if (!blob) return;

      const photo = new File(
        [blob],
        "chatvault-story.jpg",
        { type: "image/jpeg" }
      );

      showStoryMedia(photo, "image");
      closeCamera();
    }, "image/jpeg", 0.9);
  });

/* PUBLISH BUTTON */

document.getElementById("publishCreatorStory")
  ?.addEventListener("click", () => {
    if (!selectedMedia) {
      statusText.textContent = "Choose or capture a photo or video first.";
      return;
    }

    statusText.textContent =
      "Your preview is ready. Permanent story publishing will be connected to Supabase next.";
  });

/* CLEAN UP WHEN LEAVING */

window.addEventListener("pagehide", () => {
  closeCamera();

  if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
  if (musicPreviewUrl) URL.revokeObjectURL(musicPreviewUrl);
});
