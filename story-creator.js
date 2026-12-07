  
/* =====================================
   CHATVAULT STORY CREATOR
===================================== */

const photoInput = document.getElementById("creatorPhoto");
const videoInput = document.getElementById("creatorVideo");
const musicSearch = document.getElementById("musicSearch");
const musicCategory = document.getElementById("musicCategory");
const musicLibraryList = document.getElementById("musicLibraryList");
const selectedMusicBox = document.getElementById("selectedMusic");
const selectedMusicTitle = document.getElementById("selectedMusicTitle");
const removeSelectedMusicButton = document.getElementById("removeSelectedMusic");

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
let selectedMusicTrack = null;
let musicTracks = [];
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
/* =====================================
   CHATVAULT MUSIC LIBRARY
===================================== */

async function loadMusicLibrary() {
  if (!musicLibraryList) return;

  musicLibraryList.textContent = "Loading music...";

  const { data, error } = await supabaseClient
    .from("chatvault_music")
    .select("id, title, artist, audio_url, duration, category")
    .eq("is_active", true)
    .order("title");

  if (error) {
    console.error("Music loading error:", error);
    musicLibraryList.textContent = "Could not load music.";
    return;
  }

  musicTracks = data || [];
  renderMusicLibrary();
}

/* DISPLAY MUSIC */

function renderMusicLibrary() {
  if (!musicLibraryList) return;

  musicLibraryList.replaceChildren();

  const search = musicSearch?.value.trim().toLowerCase() || "";
  const category = musicCategory?.value || "all";

  const filtered = musicTracks.filter(track => {
    const matchesSearch =
      track.title.toLowerCase().includes(search) ||
      track.artist.toLowerCase().includes(search);

    const matchesCategory =
      category === "all" || track.category === category;

    return matchesSearch && matchesCategory;
  });

  if (!filtered.length) {
    musicLibraryList.textContent = "No music tracks available yet.";
    return;
  }

  filtered.forEach(track => {
    const card = document.createElement("div");
    card.className = "music-track";

    const info = document.createElement("div");
    info.className = "music-track-info";

    const title = document.createElement("strong");
    title.textContent = track.title;

    const artist = document.createElement("small");
    artist.textContent = track.artist;

    const playButton = document.createElement("button");
    playButton.type = "button";
    playButton.textContent = "▶ Preview";

    const selectButton = document.createElement("button");
    selectButton.type = "button";
    selectButton.textContent = "Select";

    playButton.addEventListener("click", () => {
      audioPlayer.src = track.audio_url;
      audioPlayer.hidden = false;
      audioPlayer.play().catch(error => {
        console.error("Music preview error:", error);
      });
    });

    selectButton.addEventListener("click", () => {
      selectedMusicTrack = track;

      audioPlayer.pause();
      audioPlayer.src = track.audio_url;
      audioPlayer.hidden = false;

      selectedMusicBox.hidden = false;
      selectedMusicTitle.textContent =
        `${track.title} — ${track.artist}`;

      statusText.textContent = "Music selected! 💜";
    });

    info.append(title, artist);
    card.append(info, playButton, selectButton);

    musicLibraryList.appendChild(card);
  });
}

/* SEARCH AND FILTER */

musicSearch?.addEventListener("input", renderMusicLibrary);

musicCategory?.addEventListener("change", renderMusicLibrary);

/* REMOVE SELECTED MUSIC */

removeSelectedMusicButton?.addEventListener("click", () => {
  selectedMusicTrack = null;

  audioPlayer.pause();
  audioPlayer.removeAttribute("src");
  audioPlayer.hidden = true;

  selectedMusicBox.hidden = true;

  statusText.textContent = "Music removed.";
});

/* LOAD LIBRARY */

loadMusicLibrary();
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
  ?.addEventListener("click", async () => {
    const publishButton = document.getElementById("publishCreatorStory");

    if (!selectedMedia) {
      statusText.textContent = "Choose or capture a photo or video first.";
      return;
    }

    if (typeof supabaseClient === "undefined") {
      statusText.textContent = "Supabase is not connected. Please refresh.";
      return;
    }

    publishButton.disabled = true;
    statusText.textContent = "Publishing your story...";

    let uploadedMediaPath = null;
    let uploadedMusicPath = null;

    try {
      const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

      if (userError || !userData.user) {
        throw new Error("Please sign in before publishing.");
      }

      const userId = userData.user.id;
      const extension = selectedMedia.name.split(".").pop() || "jpg";
      const mediaPath =
        `${userId}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabaseClient.storage
        .from("chatvault-stories")
        .upload(mediaPath, selectedMedia, {
          cacheControl: "3600",
          upsert: false,
          contentType: selectedMedia.type
        });

      if (uploadError) throw uploadError;

      uploadedMediaPath = mediaPath;

      let musicPath = null;

      if (musicInput?.files?.[0]) {
        const musicFile = musicInput.files[0];
        const musicExtension =
          musicFile.name.split(".").pop() || "audio";
 
        musicPath = `${userId}/music-${Date.now()}.${musicExtension}`;

        const { error: musicError } = await supabaseClient.storage
          .from("chatvault-stories")
          .upload(musicPath, musicFile, {
            upsert: false,
            contentType: musicFile.type
          });

        if (musicError) throw musicError;

        uploadedMusicPath = musicPath;
      }

      const { error: insertError } = await supabaseClient
        .from("stories")
        .insert({
          user_id: userId,
          media_url: mediaPath,
          media_type: selectedMediaType,
          caption: caption.value.trim(),
          sticker: selectedSticker,
          music_url: musicPath,
          privacy: document.getElementById("creatorPrivacy").value
        });

      if (insertError) throw insertError;

      statusText.textContent = "Your story has been published! 💜";

    } catch (error) {
      console.error("Story publishing error:", error);

      if (uploadedMediaPath) {
        await supabaseClient.storage
          .from("chatvault-stories")
          .remove([uploadedMediaPath]);
      }

      if (uploadedMusicPath) {
        await supabaseClient.storage
          .from("chatvault-stories")
          .remove([uploadedMusicPath]);
      }

      statusText.textContent = error.message || "Could not publish your story.";
    } finally {
      publishButton.disabled = false;
    }
  });

